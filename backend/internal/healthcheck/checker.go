package healthcheck

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Result struct {
	Status string // ok | blocked | error
	Detail string
}

type Checker struct {
	client           *http.Client
	uploadedGamesDir string
	builtinGamesDir  string
}

func NewChecker(uploadedGamesDir, builtinGamesDir string) *Checker {
	return &Checker{
		client: &http.Client{
			Timeout: 8 * time.Second,
		},
		uploadedGamesDir: uploadedGamesDir,
		builtinGamesDir:  builtinGamesDir,
	}
}

func (c *Checker) CheckGame(ctx context.Context, sourceType, playURL string) Result {
	trimmed := strings.TrimSpace(playURL)
	if trimmed == "" {
		return Result{Status: "error", Detail: "运行地址为空"}
	}

	if sourceType == "hosted" || strings.HasPrefix(trimmed, "/hosted-games/") {
		return c.checkHostedLocal(trimmed)
	}

	return c.checkExternalURL(ctx, trimmed)
}

func (c *Checker) checkHostedLocal(playURL string) Result {
	rel := strings.TrimPrefix(playURL, "/hosted-games/")
	rel = strings.SplitN(rel, "?", 2)[0]
	rel = strings.TrimLeft(rel, "/")
	if rel == "" || strings.Contains(rel, "..") {
		return Result{Status: "error", Detail: "无效的站内游戏路径"}
	}

	uploadedPath := filepath.Join(c.uploadedGamesDir, filepath.FromSlash(rel))
	if st, err := os.Stat(uploadedPath); err == nil && !st.IsDir() {
		return Result{Status: "ok", Detail: "站内托管资源包正常（独立沙箱源可访问）"}
	}

	builtinPath := filepath.Join(c.builtinGamesDir, filepath.FromSlash(rel))
	if st, err := os.Stat(builtinPath); err == nil && !st.IsDir() {
		return Result{Status: "ok", Detail: "预置托管游戏文件正常（独立沙箱源可访问）"}
	}

	return Result{Status: "error", Detail: fmt.Sprintf("未在托管目录中找到入口文件：%s", rel)}
}

func (c *Checker) checkExternalURL(ctx context.Context, rawURL string) Result {
	parsed, err := url.Parse(rawURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return Result{Status: "error", Detail: "外部链接格式无效，仅支持 http(s)://"}
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return Result{Status: "error", Detail: fmt.Sprintf("创建检测请求失败：%v", err)}
	}
	req.Header.Set("User-Agent", "PlayDock-HealthChecker/2.0")

	resp, err := c.client.Do(req)
	if err != nil {
		return Result{Status: "error", Detail: fmt.Sprintf("无法访问目标地址：%v", err)}
	}
	defer func() {
		_, _ = io.CopyN(io.Discard, resp.Body, 4096)
		_ = resp.Body.Close()
	}()

	if resp.StatusCode < 200 || resp.StatusCode >= 400 {
		return Result{
			Status: "error",
			Detail: fmt.Sprintf("目标站点返回异常状态码 HTTP %d", resp.StatusCode),
		}
	}

	// Inspect X-Frame-Options
	xfo := strings.ToUpper(strings.TrimSpace(resp.Header.Get("X-Frame-Options")))
	if xfo == "DENY" || xfo == "SAMEORIGIN" {
		return Result{
			Status: "blocked",
			Detail: fmt.Sprintf("HTTP %d，但响应头 X-Frame-Options: %s 禁止 iframe 嵌入", resp.StatusCode, xfo),
		}
	}

	// Inspect Content-Security-Policy frame-ancestors
	csp := strings.ToLower(resp.Header.Get("Content-Security-Policy"))
	if strings.Contains(csp, "frame-ancestors") {
		for _, directive := range strings.Split(csp, ";") {
			trimmedDir := strings.TrimSpace(directive)
			if strings.HasPrefix(trimmedDir, "frame-ancestors") {
				val := strings.TrimSpace(strings.TrimPrefix(trimmedDir, "frame-ancestors"))
				if val == "'none'" || val == "'self'" || (!strings.Contains(val, "*") && !strings.Contains(val, "http")) {
					return Result{
						Status: "blocked",
						Detail: fmt.Sprintf("HTTP %d，但 CSP 限制了 iframe 嵌入（%s）", resp.StatusCode, trimmedDir),
					}
				}
			}
		}
	}

	return Result{
		Status: "ok",
		Detail: fmt.Sprintf("HTTP %d 正常，支持 iframe 嵌入游玩", resp.StatusCode),
	}
}
