package db

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/playdock/game-hub-backend/internal/config"
	"github.com/playdock/game-hub-backend/internal/models"
)

var (
	reMetaContent    = regexp.MustCompile(`(?i)content\s*=\s*["']([^"']+)["']`)
	rePubOnly        = regexp.MustCompile(`^pub-\d{16}$`)
	reCaPub          = regexp.MustCompile(`^ca-pub-\d{16}$`)
	reGscHTMLFile    = regexp.MustCompile(`(?i)^google[a-z0-9]{6,64}\.html$`)
	reIndexNowKey    = regexp.MustCompile(`^[a-f0-9]{8,64}$`)
	reGtmExtract     = regexp.MustCompile(`(?i)\b(GTM-[A-Z0-9]{4,16})\b`)
	reGtmContainer   = regexp.MustCompile(`^GTM-[A-Z0-9]{4,16}$`)
	reAdSlotDigits   = regexp.MustCompile(`^\d{6,20}$`)
	reVerificationId = regexp.MustCompile(`^[A-Za-z0-9_-]{8,128}$`)
	reAdminPath      = regexp.MustCompile(`^[a-zA-Z0-9_-]{6,64}$`)
)

var reservedAdminSlugs = map[string]bool{
	"admin": true, "administrator": true, "adm": true, "login": true,
	"signin": true, "logout": true, "auth": true, "dashboard": true,
	"console": true, "manage": true, "manager": true, "panel": true,
	"cpanel": true, "wp-admin": true, "wp-login": true, "backend": true,
	"root": true, "superuser": true, "sysadmin": true, "user": true,
	"users": true, "system": true, "config": true, "settings": true,
	"api": true, "internal": true, "games": true, "game": true,
	"category": true, "categories": true, "about": true, "privacy": true,
	"terms": true, "contact": true, "zh": true, "en": true,
	"uploads": true, "covers": true, "hosted-games": true, "brand": true,
	"seo-verify": true, "_next": true, "static": true, "public": true,
	"assets": true, "favicon": true, "robots": true, "sitemap": true,
	"ads": true, "llms": true, "llms-full": true, "opengraph-image": true,
	"icon": true, "apple-icon": true,
}

func generateAdminPath() string {
	for i := 0; i < 5; i++ {
		buf := make([]byte, 4)
		if _, err := rand.Read(buf); err != nil {
			return fmt.Sprintf("%08x", time.Now().UnixNano()&0xffffffff)
		}
		candidate := hex.EncodeToString(buf)
		if !reservedAdminSlugs[candidate] {
			return candidate
		}
	}
	return fmt.Sprintf("%08x", time.Now().UnixNano()&0xffffffff)
}

func ValidateAdminPath(raw string) (string, error) {
	clean := strings.Trim(strings.TrimSpace(raw), "/")
	if !reAdminPath.MatchString(clean) {
		return "", errors.New("后台安全路径必须为 6-64 位字母、数字、短横线(-)或下划线(_)")
	}
	if reservedAdminSlugs[strings.ToLower(clean)] {
		return "", errors.New("该路径为系统保留路由或常见扫描词，请使用随机或高区分度路径")
	}
	return clean, nil
}

func resolveInitialAdminPath(cfg config.Config) string {
	if cfg.DefaultAdminInitialPath != "" {
		if valid, err := ValidateAdminPath(cfg.DefaultAdminInitialPath); err == nil {
			return valid
		}
	}
	return generateAdminPath()
}

func generateIndexNowKey() string {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return fmt.Sprintf("%032x", time.Now().UnixNano())[:32]
	}
	return hex.EncodeToString(buf)
}

func extractMetaContent(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if strings.Contains(strings.ToLower(trimmed), "<meta") {
		if m := reMetaContent.FindStringSubmatch(trimmed); len(m) == 2 {
			return strings.TrimSpace(m[1])
		}
	}
	return trimmed
}

func extractGtmContainerId(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	lower := strings.ToLower(trimmed)
	if strings.Contains(lower, "<script") || strings.Contains(lower, "googletagmanager.com") {
		if m := reGtmExtract.FindStringSubmatch(trimmed); len(m) == 2 {
			return strings.ToUpper(strings.TrimSpace(m[1]))
		}
	}
	return strings.ToUpper(trimmed)
}

func NormalizeSiteSettings(in models.SiteSettings, cfg config.Config) (models.SiteSettings, error) {
	out := in

	out.GscVerificationCode = extractMetaContent(out.GscVerificationCode)
	if out.GscVerificationCode == "" && cfg.DefaultGscVerification != "" {
		out.GscVerificationCode = extractMetaContent(cfg.DefaultGscVerification)
	}
	if out.GscVerificationCode != "" && !reVerificationId.MatchString(out.GscVerificationCode) {
		return out, errors.New("Google Search Console 验证码格式无效（应为纯 token 或完整的 <meta name=\"google-site-verification\" ...> 标签）")
	}

	out.BingVerificationCode = extractMetaContent(out.BingVerificationCode)
	if out.BingVerificationCode == "" && cfg.DefaultBingVerification != "" {
		out.BingVerificationCode = extractMetaContent(cfg.DefaultBingVerification)
	}
	if out.BingVerificationCode != "" && !reVerificationId.MatchString(out.BingVerificationCode) {
		return out, errors.New("Bing Webmaster 验证码格式无效")
	}

	out.GscHtmlFileName = strings.TrimLeft(strings.TrimSpace(out.GscHtmlFileName), "/")
	out.GscHtmlFileContent = strings.TrimSpace(out.GscHtmlFileContent)
	if out.GscHtmlFileName != "" {
		if !reGscHTMLFile.MatchString(out.GscHtmlFileName) {
			return out, errors.New("Google HTML 验证文件名格式应为 googleXXXXXXXX.html")
		}
		if out.GscHtmlFileContent == "" {
			out.GscHtmlFileContent = "google-site-verification: " + out.GscHtmlFileName
		}
	} else {
		out.GscHtmlFileContent = ""
	}

	out.IndexNowKey = strings.ToLower(strings.TrimSpace(out.IndexNowKey))
	if out.IndexNowKey == "" {
		out.IndexNowKey = generateIndexNowKey()
	} else if !reIndexNowKey.MatchString(out.IndexNowKey) {
		return out, errors.New("IndexNow Key 必须为 8-64 位小写十六进制字符 (0-9, a-f)")
	}

	out.AdsenseClientId = strings.ToLower(strings.TrimSpace(out.AdsenseClientId))
	if out.AdsenseClientId == "" && cfg.DefaultAdsenseClientID != "" {
		out.AdsenseClientId = strings.ToLower(strings.TrimSpace(cfg.DefaultAdsenseClientID))
	}
	if rePubOnly.MatchString(out.AdsenseClientId) {
		out.AdsenseClientId = "ca-" + out.AdsenseClientId
	}
	if out.AdsenseClientId != "" && !reCaPub.MatchString(out.AdsenseClientId) {
		return out, errors.New("AdSense 发布商 ID 格式无效，请填写 ca-pub-XXXXXXXXXXXXXXXX（16 位数字）")
	}

	out.GtmContainerId = extractGtmContainerId(out.GtmContainerId)
	if out.GtmContainerId == "" && cfg.DefaultGtmContainerID != "" {
		out.GtmContainerId = extractGtmContainerId(cfg.DefaultGtmContainerID)
	}
	if out.GtmContainerId != "" && !reGtmContainer.MatchString(out.GtmContainerId) {
		return out, errors.New("Google Tag Manager 容器 ID 格式无效，请填写 GTM-XXXXXXX（Google Analytics 请在 GTM 容器内配置）")
	}

	slots := []*string{
		&out.AdsenseSlotHomeTop,
		&out.AdsenseSlotCategoryTop,
		&out.AdsenseSlotGameBottom,
		&out.AdsenseSlotGameSidebar,
	}
	for _, slotPtr := range slots {
		*slotPtr = strings.TrimSpace(*slotPtr)
		if *slotPtr != "" && !reAdSlotDigits.MatchString(*slotPtr) {
			return out, errors.New("AdSense 广告单元 Slot ID 应为 6-20 位纯数字")
		}
	}

	out.AdsTxtCustomLines = strings.TrimSpace(out.AdsTxtCustomLines)
	out.ContactEmail = strings.TrimSpace(out.ContactEmail)
	if out.ContactEmail == "" {
		if cfg.DefaultContactEmail != "" {
			out.ContactEmail = cfg.DefaultContactEmail
		} else {
			out.ContactEmail = "support@playdock.top"
		}
	}

	return out, nil
}

func BuildAdsTxt(s models.SiteSettings) string {
	var lines []string
	seen := make(map[string]bool)

	if strings.HasPrefix(s.AdsenseClientId, "ca-pub-") {
		pubID := strings.TrimPrefix(s.AdsenseClientId, "ca-")
		primary := fmt.Sprintf("google.com, %s, DIRECT, f08c47fec0942fa0", pubID)
		lines = append(lines, primary)
		seen[strings.ToLower(primary)] = true
	} else {
		lines = append(lines, "# PlayDock (playdock.top) ads.txt")
	}

	if s.AdsTxtCustomLines != "" {
		for _, rawLine := range strings.Split(s.AdsTxtCustomLines, "\n") {
			trimmed := strings.TrimSpace(rawLine)
			if trimmed == "" {
				continue
			}
			key := strings.ToLower(trimmed)
			if seen[key] {
				continue
			}
			seen[key] = true
			lines = append(lines, trimmed)
		}
	}

	return strings.Join(lines, "\n") + "\n"
}

func (s *Store) ensureDefaultSiteSettings(ctx context.Context, cfg config.Config) error {
	var payloadBytes []byte
	var adminPath string
	var updatedAt time.Time
	err := s.Pool.QueryRow(ctx, `SELECT payload, admin_path, updated_at FROM site_settings WHERE id = 1`).Scan(&payloadBytes, &adminPath, &updatedAt)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	if errors.Is(err, pgx.ErrNoRows) {
		initial, normErr := NormalizeSiteSettings(models.SiteSettings{
			IndexNowKey:    generateIndexNowKey(),
			AdsenseAutoAds: true,
			ContactEmail:   cfg.DefaultContactEmail,
		}, cfg)
		if normErr != nil {
			initial = models.SiteSettings{
				IndexNowKey:    generateIndexNowKey(),
				AdsenseAutoAds: true,
				ContactEmail:   "support@playdock.top",
			}
		}
		raw, _ := json.Marshal(initial)
		initPath := resolveInitialAdminPath(cfg)
		_, execErr := s.Pool.Exec(ctx,
			`INSERT INTO site_settings (id, payload, admin_path, updated_at) VALUES (1, $1::jsonb, $2, NOW()) ON CONFLICT (id) DO NOTHING`,
			string(raw), initPath,
		)
		return execErr
	}

	var stored models.SiteSettings
	if unmarshalErr := json.Unmarshal(payloadBytes, &stored); unmarshalErr == nil && strings.TrimSpace(stored.IndexNowKey) == "" {
		stored.IndexNowKey = generateIndexNowKey()
		if stored.ContactEmail == "" {
			stored.ContactEmail = cfg.DefaultContactEmail
		}
		raw, _ := json.Marshal(stored)
		_, _ = s.Pool.Exec(ctx, `UPDATE site_settings SET payload = $1::jsonb, updated_at = NOW() WHERE id = 1`, string(raw))
	}

	if strings.TrimSpace(adminPath) == "" {
		initPath := resolveInitialAdminPath(cfg)
		_, _ = s.Pool.Exec(ctx, `UPDATE site_settings SET admin_path = $1, updated_at = NOW() WHERE id = 1 AND admin_path = ''`, initPath)
	}
	return nil
}

func (s *Store) GetAdminSecuritySettings(ctx context.Context) (models.AdminSecuritySettings, error) {
	var adminPath string
	var updatedAt time.Time
	err := s.Pool.QueryRow(ctx, `SELECT admin_path, updated_at FROM site_settings WHERE id = 1`).Scan(&adminPath, &updatedAt)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return models.AdminSecuritySettings{}, err
	}
	if errors.Is(err, pgx.ErrNoRows) || strings.TrimSpace(adminPath) == "" {
		generated := generateAdminPath()
		err = s.Pool.QueryRow(ctx, `
			INSERT INTO site_settings (id, admin_path, updated_at)
			VALUES (1, $1, NOW())
			ON CONFLICT (id) DO UPDATE SET
				admin_path = CASE WHEN site_settings.admin_path = '' THEN EXCLUDED.admin_path ELSE site_settings.admin_path END,
				updated_at = NOW()
			RETURNING admin_path, updated_at
		`, generated).Scan(&adminPath, &updatedAt)
		if err != nil {
			return models.AdminSecuritySettings{}, err
		}
	}
	return models.AdminSecuritySettings{
		AdminPath: adminPath,
		UpdatedAt: updatedAt,
	}, nil
}

func (s *Store) VerifyAdminPath(ctx context.Context, candidate string) bool {
	trimmed := strings.TrimSpace(candidate)
	if trimmed == "" {
		return false
	}
	sec, err := s.GetAdminSecuritySettings(ctx)
	if err != nil || sec.AdminPath == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(sec.AdminPath), []byte(trimmed)) == 1
}

func (s *Store) UpdateAdminPath(ctx context.Context, rawPath, actor string) (models.AdminSecuritySettings, error) {
	clean, err := ValidateAdminPath(rawPath)
	if err != nil {
		return models.AdminSecuritySettings{}, err
	}

	var updatedAt time.Time
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO site_settings (id, admin_path, updated_at)
		VALUES (1, $1, NOW())
		ON CONFLICT (id) DO UPDATE SET admin_path = EXCLUDED.admin_path, updated_at = NOW()
		RETURNING updated_at
	`, clean).Scan(&updatedAt)
	if err != nil {
		return models.AdminSecuritySettings{}, err
	}

	_ = s.AddAuditLog(
		ctx,
		actor,
		"更新后台安全入口路径",
		"security",
		"admin_path",
		fmt.Sprintf("已更新为 %d 位自定义安全路径", len(clean)),
	)

	return models.AdminSecuritySettings{
		AdminPath: clean,
		UpdatedAt: updatedAt,
	}, nil
}

func (s *Store) GetSiteSettings(ctx context.Context, cfg config.Config) (models.SiteSettings, error) {
	var payloadBytes []byte
	var updatedAt time.Time
	err := s.Pool.QueryRow(ctx, `SELECT payload, updated_at FROM site_settings WHERE id = 1`).Scan(&payloadBytes, &updatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			def, _ := NormalizeSiteSettings(models.SiteSettings{
				AdsenseAutoAds: true,
			}, cfg)
			def.UpdatedAt = time.Now().UTC()
			return def, nil
		}
		return models.SiteSettings{}, err
	}

	var current models.SiteSettings
	if len(payloadBytes) > 0 {
		if err := json.Unmarshal(payloadBytes, &current); err != nil {
			return models.SiteSettings{}, err
		}
	}
	norm, err := NormalizeSiteSettings(current, cfg)
	if err != nil {
		// Fall back cleanly if legacy env overrides broke strict validation
		norm = current
	}
	norm.UpdatedAt = updatedAt
	return norm, nil
}

func (s *Store) UpdateSiteSettings(ctx context.Context, input models.SiteSettings, cfg config.Config, actor string) (models.SiteSettings, error) {
	existing, _ := s.GetSiteSettings(ctx, cfg)
	if strings.TrimSpace(input.IndexNowKey) == "" && existing.IndexNowKey != "" {
		input.IndexNowKey = existing.IndexNowKey
	}

	normalized, err := NormalizeSiteSettings(input, cfg)
	if err != nil {
		return models.SiteSettings{}, err
	}

	raw, err := json.Marshal(normalized)
	if err != nil {
		return models.SiteSettings{}, err
	}

	var updatedAt time.Time
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO site_settings (id, payload, updated_at)
		VALUES (1, $1::jsonb, NOW())
		ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
		RETURNING updated_at
	`, string(raw)).Scan(&updatedAt)
	if err != nil {
		return models.SiteSettings{}, err
	}
	normalized.UpdatedAt = updatedAt

	_ = s.AddAuditLog(
		ctx,
		actor,
		"更新 SEO 与变现配置",
		"settings",
		"site_settings",
		fmt.Sprintf("AdSense=%v (%s), GSC=%v, GTM=%s",
			normalized.AdsenseEnabled,
			normalized.AdsenseClientId,
			normalized.GscVerificationCode != "" || normalized.GscHtmlFileName != "",
			normalized.GtmContainerId,
		),
	)

	return normalized, nil
}
