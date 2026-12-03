package uploads

import (
	"archive/zip"
	"bytes"
	"crypto/md5"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"html"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/playdock/game-hub-backend/internal/models"
)

const (
	MaxExtractedFiles = 600
	MaxExtractedBytes = 150 * 1024 * 1024 // 150 MB
)

var (
	nonSlugRe     = regexp.MustCompile(`[^a-z0-9]+`)
	hexColorRe    = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	allowedImages = map[string]bool{
		".png":  true,
		".jpg":  true,
		".jpeg": true,
		".webp": true,
		".gif":  true,
		".svg":  true,
	}
	blockedBundleExts = map[string]bool{
		".exe": true,
		".dll": true,
		".sh":  true,
		".bat": true,
		".cmd": true,
		".ps1": true,
		".php": true,
		".py":  true,
		".rb":  true,
		".pl":  true,
		".jar": true,
	}
)

func randomHex(nBytes int) string {
	b := make([]byte, nBytes)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func SanitizeSlug(input, fallbackPrefix string) string {
	clean := strings.ToLower(strings.TrimSpace(input))
	clean = nonSlugRe.ReplaceAllString(clean, "-")
	clean = strings.Trim(clean, "-")
	if len(clean) > 48 {
		clean = strings.TrimRight(clean[:48], "-")
	}
	if len(clean) >= 2 {
		return clean
	}
	return fmt.Sprintf("%s-%s", fallbackPrefix, randomHex(4))
}

func isSafeSubpath(rootDir, targetPath string) bool {
	absRoot, err1 := filepath.Abs(rootDir)
	absTarget, err2 := filepath.Abs(targetPath)
	if err1 != nil || err2 != nil {
		return false
	}
	rel, err := filepath.Rel(absRoot, absTarget)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(os.PathSeparator)) && !filepath.IsAbs(rel)
}

func ExtractGameBundle(data []byte, originalName, uploadedGamesDir, preferredSlug, sandboxPublicURL string) (*models.UploadBundleResponse, error) {
	if err := os.MkdirAll(uploadedGamesDir, 0o755); err != nil {
		return nil, fmt.Errorf("创建存储目录失败: %w", err)
	}

	ext := strings.ToLower(filepath.Ext(originalName))
	baseName := strings.TrimSuffix(filepath.Base(originalName), filepath.Ext(originalName))
	slugSource := preferredSlug
	if strings.TrimSpace(slugSource) == "" {
		slugSource = baseName
	}
	bundleDir := fmt.Sprintf("%s-%s", SanitizeSlug(slugSource, "game"), randomHex(3))
	targetDir := filepath.Join(uploadedGamesDir, bundleDir)
	if err := os.MkdirAll(targetDir, 0o755); err != nil {
		return nil, err
	}

	cleanup := func() {
		_ = os.RemoveAll(targetDir)
	}

	if ext == ".html" || ext == ".htm" {
		outPath := filepath.Join(targetDir, "index.html")
		if err := os.WriteFile(outPath, data, 0o644); err != nil {
			cleanup()
			return nil, err
		}
		playURL := fmt.Sprintf("/hosted-games/%s/index.html", bundleDir)
		return &models.UploadBundleResponse{
			PlayURL:    playURL,
			SandboxURL: strings.TrimRight(sandboxPublicURL, "/") + playURL,
			BundleDir:  bundleDir,
			EntryFile:  "index.html",
			FileCount:  1,
			TotalBytes: int64(len(data)),
		}, nil
	}

	if ext != ".zip" {
		cleanup()
		return nil, errors.New("仅支持上传 .zip HTML5 游戏压缩包或单个 .html 游戏文件")
	}

	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		cleanup()
		return nil, errors.New("无法解析 ZIP 压缩包，请确认文件完整未损坏")
	}

	var files []*zip.File
	for _, f := range zr.File {
		norm := strings.ReplaceAll(f.Name, "\\", "/")
		if norm == "" || strings.HasPrefix(norm, "__MACOSX/") || strings.HasSuffix(norm, "/.DS_Store") || norm == ".DS_Store" {
			continue
		}
		if f.FileInfo().IsDir() {
			continue
		}
		files = append(files, f)
	}

	if len(files) == 0 {
		cleanup()
		return nil, errors.New("压缩包为空，请至少包含 index.html 入口文件")
	}
	if len(files) > MaxExtractedFiles {
		cleanup()
		return nil, fmt.Errorf("压缩包内文件数量超过上限（最多 %d 个文件）", MaxExtractedFiles)
	}

	// Detect if all files share one single top-level folder and strip it
	topDirs := map[string]bool{}
	for _, f := range files {
		norm := strings.TrimLeft(strings.ReplaceAll(f.Name, "\\", "/"), "/")
		parts := strings.Split(norm, "/")
		if len(parts) > 1 {
			topDirs[parts[0]] = true
		} else {
			topDirs[""] = true
		}
	}
	stripPrefix := ""
	if len(topDirs) == 1 {
		for k := range topDirs {
			if k != "" && !strings.Contains(k, "..") {
				stripPrefix = k + "/"
			}
		}
	}

	var totalBytes int64
	var extractedFiles []string

	for _, f := range files {
		if f.Mode()&os.ModeSymlink != 0 {
			cleanup()
			return nil, fmt.Errorf("压缩包包含不允许的符号链接：%s", f.Name)
		}
		relPath := strings.TrimLeft(strings.ReplaceAll(f.Name, "\\", "/"), "/")
		if stripPrefix != "" && strings.HasPrefix(relPath, stripPrefix) {
			relPath = strings.TrimPrefix(relPath, stripPrefix)
		}
		if relPath == "" || strings.ContainsRune(relPath, '\x00') {
			continue
		}
		if strings.Contains(relPath, "..") {
			cleanup()
			return nil, fmt.Errorf("检测到不安全的压缩包路径：%s", f.Name)
		}
		fileExt := strings.ToLower(filepath.Ext(relPath))
		if blockedBundleExts[fileExt] {
			cleanup()
			return nil, fmt.Errorf("压缩包包含不允许的可执行文件类型：%s", relPath)
		}

		destPath := filepath.Join(targetDir, filepath.FromSlash(relPath))
		if !isSafeSubpath(targetDir, destPath) {
			cleanup()
			return nil, fmt.Errorf("检测到路径穿越风险：%s", f.Name)
		}

		if err := os.MkdirAll(filepath.Dir(destPath), 0o755); err != nil {
			cleanup()
			return nil, err
		}

		rc, err := f.Open()
		if err != nil {
			cleanup()
			return nil, err
		}
		limited := io.LimitReader(rc, MaxExtractedBytes-totalBytes+1)
		content, readErr := io.ReadAll(limited)
		_ = rc.Close()
		if readErr != nil {
			cleanup()
			return nil, readErr
		}
		totalBytes += int64(len(content))
		if totalBytes > MaxExtractedBytes {
			cleanup()
			return nil, errors.New("解压后总体积超过 150MB 限制，请精简资源后重试")
		}

		if err := os.WriteFile(destPath, content, 0o644); err != nil {
			cleanup()
			return nil, err
		}
		extractedFiles = append(extractedFiles, relPath)
	}

	var htmlCandidates []string
	for _, p := range extractedFiles {
		lower := strings.ToLower(p)
		if strings.HasSuffix(lower, ".html") || strings.HasSuffix(lower, ".htm") {
			htmlCandidates = append(htmlCandidates, p)
		}
	}
	if len(htmlCandidates) == 0 {
		cleanup()
		return nil, errors.New("压缩包内未找到 index.html 或任何 HTML 入口文件")
	}

	sort.Slice(htmlCandidates, func(i, j int) bool {
		aIndex := strings.EqualFold(filepath.Base(htmlCandidates[i]), "index.html")
		bIndex := strings.EqualFold(filepath.Base(htmlCandidates[j]), "index.html")
		if aIndex != bIndex {
			return aIndex
		}
		return strings.Count(htmlCandidates[i], "/") < strings.Count(htmlCandidates[j], "/")
	})

	entry := htmlCandidates[0]
	playURL := fmt.Sprintf("/hosted-games/%s/%s", bundleDir, entry)
	return &models.UploadBundleResponse{
		PlayURL:    playURL,
		SandboxURL: strings.TrimRight(sandboxPublicURL, "/") + playURL,
		BundleDir:  bundleDir,
		EntryFile:  entry,
		FileCount:  len(extractedFiles),
		TotalBytes: totalBytes,
	}, nil
}

func SaveCoverImage(data []byte, originalName, uploadedCoversDir string) (*models.UploadCoverResponse, error) {
	if err := os.MkdirAll(uploadedCoversDir, 0o755); err != nil {
		return nil, err
	}
	ext := strings.ToLower(filepath.Ext(originalName))
	if !allowedImages[ext] {
		return nil, errors.New("封面仅支持 PNG、JPG、WEBP、GIF 或 SVG 图片格式")
	}
	filename := fmt.Sprintf("cover-%d-%s%s", time.Now().UnixMilli(), randomHex(4), ext)
	outPath := filepath.Join(uploadedCoversDir, filename)
	if err := os.WriteFile(outPath, data, 0o644); err != nil {
		return nil, err
	}
	return &models.UploadCoverResponse{
		CoverURL:  "/uploads/covers/" + filename,
		Filename:  filename,
		SizeBytes: int64(len(data)),
	}, nil
}

func GenerateStudioCoverSVG(title, categoryName, accentColor, uploadedCoversDir string) (*models.UploadCoverResponse, error) {
	if err := os.MkdirAll(uploadedCoversDir, 0o755); err != nil {
		return nil, err
	}
	safeAccent := "#1E5EFF"
	if hexColorRe.MatchString(accentColor) {
		safeAccent = accentColor
	}
	trimmedTitle := strings.TrimSpace(title)
	if trimmedTitle == "" {
		trimmedTitle = "未命名游戏"
	}
	titleRunes := []rune(trimmedTitle)
	if len(titleRunes) > 18 {
		trimmedTitle = string(titleRunes[:18])
	}
	trimmedCat := strings.TrimSpace(categoryName)
	if trimmedCat == "" {
		trimmedCat = "精选游戏"
	}

	sum := md5.Sum([]byte(trimmedTitle + ":" + trimmedCat))
	cx1 := 520 + int(sum[0])%180
	cy1 := 110 + int(sum[1])%140
	r1 := 130 + int(sum[2])%80
	rx := 110 + int(sum[3])%140
	ry := 330 + int(sum[4])%90

	svg := fmt.Sprintf(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%%" stop-color="#0B101D"/>
      <stop offset="100%%" stop-color="#192642"/>
    </linearGradient>
    <linearGradient id="ac" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%%" stop-color="%s" stop-opacity="0.92"/>
      <stop offset="100%%" stop-color="%s" stop-opacity="0.22"/>
    </linearGradient>
    <pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <rect width="800" height="500" fill="url(#g)"/>
  <circle cx="%d" cy="%d" r="%d" fill="url(#ac)"/>
  <rect x="%d" y="%d" width="210" height="210" rx="28" fill="%s" fill-opacity="0.16" transform="rotate(-14 %d %d)"/>
  <rect x="48" y="48" width="144" height="36" rx="8" fill="%s"/>
  <text x="120" y="72" text-anchor="middle" fill="#FFFFFF" font-family="Noto Sans SC, Space Grotesk, sans-serif" font-size="16" font-weight="700">%s</text>
  <text x="48" y="346" fill="#FFFFFF" font-family="Noto Sans SC, Space Grotesk, sans-serif" font-size="50" font-weight="700">%s</text>
  <rect x="48" y="378" width="84" height="6" rx="3" fill="%s"/>
  <text x="48" y="424" fill="#94A3B8" font-family="Space Grotesk, sans-serif" font-size="18" font-weight="600">PLAYDOCK SANDBOX EDITION</text>
</svg>`,
		safeAccent, safeAccent, cx1, cy1, r1, rx, ry, safeAccent, rx, ry,
		safeAccent, html.EscapeString(trimmedCat), html.EscapeString(trimmedTitle), safeAccent,
	)

	filename := fmt.Sprintf("generated-%d-%s.svg", time.Now().UnixMilli(), randomHex(3))
	outPath := filepath.Join(uploadedCoversDir, filename)
	if err := os.WriteFile(outPath, []byte(svg), 0o644); err != nil {
		return nil, err
	}
	return &models.UploadCoverResponse{
		CoverURL:  "/uploads/covers/" + filename,
		Filename:  filename,
		SizeBytes: int64(len(svg)),
	}, nil
}

func DeleteHostedBundleIfOwned(bundleDir *string, uploadedGamesDir string) {
	if bundleDir == nil {
		return
	}
	dir := strings.TrimSpace(*bundleDir)
	if dir == "" || strings.Contains(dir, "/") || strings.Contains(dir, "\\") || strings.Contains(dir, "..") {
		return
	}
	target := filepath.Join(uploadedGamesDir, dir)
	if isSafeSubpath(uploadedGamesDir, target) {
		_ = os.RemoveAll(target)
	}
}
