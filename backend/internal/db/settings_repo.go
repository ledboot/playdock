package db

import (
	"context"
	"crypto/rand"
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
	reGaMeasurement  = regexp.MustCompile(`^(G|GT|AW)-[A-Z0-9]{4,20}$`)
	reAdSlotDigits   = regexp.MustCompile(`^\d{6,20}$`)
	reVerificationId = regexp.MustCompile(`^[A-Za-z0-9_-]{8,128}$`)
)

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

	out.GaMeasurementId = strings.ToUpper(strings.TrimSpace(out.GaMeasurementId))
	if out.GaMeasurementId == "" && cfg.DefaultGaMeasurementID != "" {
		out.GaMeasurementId = strings.ToUpper(strings.TrimSpace(cfg.DefaultGaMeasurementID))
	}
	if out.GaMeasurementId != "" && !reGaMeasurement.MatchString(out.GaMeasurementId) {
		return out, errors.New("GA4 衡量 ID 格式无效，应形如 G-XXXXXXXXXX")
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
		lines = append(lines, "# PlayDock (playdock.top) ads.txt - Configure AdSense Publisher ID in /admin")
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
	var updatedAt time.Time
	err := s.Pool.QueryRow(ctx, `SELECT payload, updated_at FROM site_settings WHERE id = 1`).Scan(&payloadBytes, &updatedAt)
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
		_, execErr := s.Pool.Exec(ctx,
			`INSERT INTO site_settings (id, payload, updated_at) VALUES (1, $1::jsonb, NOW()) ON CONFLICT (id) DO NOTHING`,
			string(raw),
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
	return nil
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
		fmt.Sprintf("AdSense=%v (%s), GSC=%v, GA=%s",
			normalized.AdsenseEnabled,
			normalized.AdsenseClientId,
			normalized.GscVerificationCode != "" || normalized.GscHtmlFileName != "",
			normalized.GaMeasurementId,
		),
	)

	return normalized, nil
}
