package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/models"
)

var reGeoCode = regexp.MustCompile(`^[A-Z]{2}$`)

type TrendGameSnapshot struct {
	ID                int64
	Slug              string
	Title             string
	TitleEn           string
	DescriptionEn     string
	TagsEn            []string
	CategorySlug      string
	SourceType        string
	Provider          string
	ExternalID        string
	PlayURL           string
	HealthStatus      string
	Featured          bool
	TrendKeywords     []string
	ExternalScore     float64
	TrendReason       string
	TrendPinned       bool
	BannerRank        int
	BannerLastShownAt *time.Time
	BannerStreakDays  int
}

type ScoreUpdate struct {
	Score  float64
	Reason string
}

func DefaultTrendSettings() models.TrendSettings {
	return models.TrendSettings{
		Enabled:                  true,
		IntervalHours:            24,
		Geos:                     []string{"US", "GB"},
		EnableGoogleRSS:          true,
		EnableGoogleAutocomplete: true,
		EnableBigQuery:           false,
		EnableSerpAPI:            false,
		AutoDiscoverMode:         "draft",
		MaxDiscoverPerRun:        2,
		MaxPublishedCap:          180,
		MinOriginalsInBanner:     1,
		MaxPerCategoryInBanner:   1,
		CooldownDays:             5,
	}
}

func NormalizeTrendSettings(in models.TrendSettings) models.TrendSettings {
	out := in

	if out.IntervalHours < 1 {
		out.IntervalHours = 24
	}
	if out.IntervalHours > 168 {
		out.IntervalHours = 168
	}

	var geos []string
	seenGeo := map[string]bool{}
	for _, raw := range out.Geos {
		code := strings.ToUpper(strings.TrimSpace(raw))
		if reGeoCode.MatchString(code) && !seenGeo[code] {
			seenGeo[code] = true
			geos = append(geos, code)
		}
		if len(geos) >= 5 {
			break
		}
	}
	if len(geos) == 0 {
		geos = []string{"US", "GB"}
	}
	out.Geos = geos

	out.BigQueryProjectID = strings.TrimSpace(out.BigQueryProjectID)
	out.BigQueryCredentialsJSON = strings.TrimSpace(out.BigQueryCredentialsJSON)
	out.SerpAPIKey = strings.TrimSpace(out.SerpAPIKey)

	if out.ClearBigQueryCredentials {
		out.BigQueryCredentialsJSON = ""
	}
	if out.ClearSerpAPIKey {
		out.SerpAPIKey = ""
	}
	out.ClearBigQueryCredentials = false
	out.ClearSerpAPIKey = false

	out.HasBigQueryCredentials = out.BigQueryCredentialsJSON != ""
	out.HasSerpAPIKey = out.SerpAPIKey != ""

	switch strings.ToLower(strings.TrimSpace(out.AutoDiscoverMode)) {
	case "off", "draft", "publish":
		out.AutoDiscoverMode = strings.ToLower(strings.TrimSpace(out.AutoDiscoverMode))
	default:
		out.AutoDiscoverMode = "draft"
	}

	if out.MaxDiscoverPerRun < 0 {
		out.MaxDiscoverPerRun = 0
	}
	if out.MaxDiscoverPerRun > 10 {
		out.MaxDiscoverPerRun = 10
	}

	if out.MaxPublishedCap < 30 {
		out.MaxPublishedCap = 180
	}
	if out.MaxPublishedCap > 5000 {
		out.MaxPublishedCap = 5000
	}

	if out.MinOriginalsInBanner < 0 {
		out.MinOriginalsInBanner = 0
	}
	if out.MinOriginalsInBanner > 6 {
		out.MinOriginalsInBanner = 6
	}

	if out.MaxPerCategoryInBanner < 1 {
		out.MaxPerCategoryInBanner = 1
	}
	if out.MaxPerCategoryInBanner > 6 {
		out.MaxPerCategoryInBanner = 6
	}

	if out.CooldownDays < 0 {
		out.CooldownDays = 0
	}
	if out.CooldownDays > 30 {
		out.CooldownDays = 30
	}

	return out
}

func SanitizeTrendSettingsForAPI(in models.TrendSettings) models.TrendSettings {
	out := in
	out.HasBigQueryCredentials = strings.TrimSpace(in.BigQueryCredentialsJSON) != ""
	out.HasSerpAPIKey = strings.TrimSpace(in.SerpAPIKey) != ""
	out.BigQueryCredentialsJSON = ""
	out.SerpAPIKey = ""
	out.ClearBigQueryCredentials = false
	out.ClearSerpAPIKey = false
	return out
}

func (s *Store) ensureDefaultTrendSettings(ctx context.Context) error {
	var exists int
	err := s.Pool.QueryRow(ctx, `SELECT 1 FROM trend_settings WHERE id = 1`).Scan(&exists)
	if err == nil {
		return nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	def := NormalizeTrendSettings(DefaultTrendSettings())
	raw, err := json.Marshal(def)
	if err != nil {
		return err
	}
	_, err = s.Pool.Exec(ctx,
		`INSERT INTO trend_settings (id, payload, updated_at) VALUES (1, $1::jsonb, NOW()) ON CONFLICT (id) DO NOTHING`,
		string(raw),
	)
	return err
}

func (s *Store) GetTrendSettings(ctx context.Context) (models.TrendSettings, error) {
	var payloadBytes []byte
	var updatedAt time.Time
	err := s.Pool.QueryRow(ctx, `SELECT payload, updated_at FROM trend_settings WHERE id = 1`).Scan(&payloadBytes, &updatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			def := NormalizeTrendSettings(DefaultTrendSettings())
			def.UpdatedAt = time.Now().UTC()
			return def, nil
		}
		return models.TrendSettings{}, err
	}
	cur := DefaultTrendSettings()
	if len(payloadBytes) > 0 {
		if err := json.Unmarshal(payloadBytes, &cur); err != nil {
			return models.TrendSettings{}, err
		}
	}
	norm := NormalizeTrendSettings(cur)
	norm.UpdatedAt = updatedAt
	return norm, nil
}

func (s *Store) UpdateTrendSettings(ctx context.Context, input models.TrendSettings, actor string) (models.TrendSettings, error) {
	existing, _ := s.GetTrendSettings(ctx)
	if !input.ClearBigQueryCredentials && strings.TrimSpace(input.BigQueryCredentialsJSON) == "" {
		input.BigQueryCredentialsJSON = existing.BigQueryCredentialsJSON
	}
	if !input.ClearSerpAPIKey && strings.TrimSpace(input.SerpAPIKey) == "" {
		input.SerpAPIKey = existing.SerpAPIKey
	}

	norm := NormalizeTrendSettings(input)
	raw, err := json.Marshal(norm)
	if err != nil {
		return models.TrendSettings{}, err
	}

	var updatedAt time.Time
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO trend_settings (id, payload, updated_at)
		VALUES (1, $1::jsonb, NOW())
		ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
		RETURNING updated_at
	`, string(raw)).Scan(&updatedAt)
	if err != nil {
		return models.TrendSettings{}, err
	}
	norm.UpdatedAt = updatedAt

	_ = s.AddAuditLog(
		ctx,
		actor,
		"更新 Google 趋势 Banner 配置",
		"trends",
		"trend_settings",
		fmt.Sprintf("enabled=%v, interval=%dh, mode=%s, rss=%v, ac=%v, bq=%v, serp=%v",
			norm.Enabled, norm.IntervalHours, norm.AutoDiscoverMode,
			norm.EnableGoogleRSS, norm.EnableGoogleAutocomplete,
			norm.EnableBigQuery, norm.EnableSerpAPI,
		),
	)

	return norm, nil
}

func (s *Store) ListTrendGameSnapshots(ctx context.Context, status string) ([]TrendGameSnapshot, error) {
	rows, err := s.Pool.Query(ctx, `
		SELECT
			g.id, g.slug, g.title, g.title_en, g.description_en, g.tags_en,
			COALESCE(c.slug, ''), g.source_type, g.provider, g.external_id,
			g.play_url, g.health_status, g.featured,
			g.trend_keywords, g.external_trend_score, g.trend_reason, g.trend_pinned,
			g.banner_rank, g.banner_last_shown_at, g.banner_streak_days
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		WHERE g.status = $1
		ORDER BY g.id ASC
	`, status)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []TrendGameSnapshot
	for rows.Next() {
		var item TrendGameSnapshot
		if err := rows.Scan(
			&item.ID, &item.Slug, &item.Title, &item.TitleEn, &item.DescriptionEn, &item.TagsEn,
			&item.CategorySlug, &item.SourceType, &item.Provider, &item.ExternalID,
			&item.PlayURL, &item.HealthStatus, &item.Featured,
			&item.TrendKeywords, &item.ExternalScore, &item.TrendReason, &item.TrendPinned,
			&item.BannerRank, &item.BannerLastShownAt, &item.BannerStreakDays,
		); err != nil {
			return nil, err
		}
		if item.TagsEn == nil {
			item.TagsEn = []string{}
		}
		if item.TrendKeywords == nil {
			item.TrendKeywords = []string{}
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func (s *Store) ApplyTrendBannerUpdates(
	ctx context.Context,
	allScores map[int64]ScoreUpdate,
	bannerIDs []int64,
	now time.Time,
) error {
	tx, err := s.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	for id, upd := range allScores {
		if _, err := tx.Exec(ctx,
			`UPDATE games SET external_trend_score = $1, trend_reason = $2 WHERE id = $3`,
			upd.Score, upd.Reason, id,
		); err != nil {
			return err
		}
	}

	if len(bannerIDs) == 0 {
		if _, err := tx.Exec(ctx, `
			UPDATE games
			SET banner_rank = 0, banner_streak_days = 0, featured = FALSE
			WHERE status = 'published' AND trend_pinned = FALSE AND (banner_rank > 0 OR featured = TRUE)
		`); err != nil {
			return err
		}
	} else {
		if _, err := tx.Exec(ctx, `
			UPDATE games
			SET banner_rank = 0, banner_streak_days = 0, featured = FALSE
			WHERE status = 'published'
			  AND trend_pinned = FALSE
			  AND NOT (id = ANY($1))
			  AND (banner_rank > 0 OR featured = TRUE)
		`, bannerIDs); err != nil {
			return err
		}

		// Clear banner_rank on pinned items outside bannerIDs as well so rank 1..6 stays clean
		if _, err := tx.Exec(ctx, `
			UPDATE games
			SET banner_rank = 0
			WHERE status = 'published' AND NOT (id = ANY($1)) AND banner_rank > 0
		`, bannerIDs); err != nil {
			return err
		}

		cutoff := now.Add(-48 * time.Hour)
		for idx, id := range bannerIDs {
			rank := idx + 1
			if _, err := tx.Exec(ctx, `
				UPDATE games
				SET
					banner_rank = $1,
					featured = TRUE,
					banner_streak_days = CASE
						WHEN banner_last_shown_at IS NOT NULL AND banner_last_shown_at >= $2
							THEN banner_streak_days + 1
						ELSE 1
					END,
					banner_last_shown_at = $3,
					updated_at = $3
				WHERE id = $4
			`, rank, cutoff, now, id); err != nil {
				return err
			}
		}
	}

	return tx.Commit(ctx)
}

func (s *Store) ReactivateArchivedGameForTrend(
	ctx context.Context,
	id int64,
	targetStatus string,
	score float64,
	reason string,
) (*models.Game, error) {
	now := time.Now().UTC()
	var pubAt *time.Time
	if targetStatus == "published" {
		pubAt = &now
	}
	if _, err := s.Pool.Exec(ctx, `
		UPDATE games
		SET
			status = $1,
			health_status = 'ok',
			health_detail = 'Google 趋势联动自动体检通过',
			last_checked_at = $2,
			external_trend_score = $3,
			trend_reason = $4,
			published_at = COALESCE(published_at, $5),
			updated_at = $2
		WHERE id = $6
	`, targetStatus, now, score, reason, pubAt, id); err != nil {
		return nil, err
	}
	return s.GetGameByID(ctx, id)
}

func (s *Store) InsertDiscoveredGDGame(
	ctx context.Context,
	item gamedist.PreviewItem,
	targetStatus string,
	score float64,
	reason string,
) (*models.Game, error) {
	var existingID int64
	err := s.Pool.QueryRow(ctx,
		`SELECT id FROM games WHERE provider = 'gamedistribution' AND external_id = $1`,
		item.Md5,
	).Scan(&existingID)
	if err == nil {
		return nil, fmt.Errorf("duplicate external_id: %s", item.Md5)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	mapping := gamedist.MapCategory(item.Categories)
	catID, err := s.EnsureCategoryByMapping(ctx, mapping)
	if err != nil {
		return nil, err
	}
	slug, err := s.ensureUniqueSlug(ctx, item.Title, nil)
	if err != nil {
		return nil, err
	}

	inputModes := []string{"mouse", "keyboard"}
	if item.MobileFriendly {
		inputModes = append(inputModes, "touch")
	}
	taglineEn := firstSummaryLine(item.Description, 110)
	taglineZh := fmt.Sprintf("[%s · %s] %s", mapping.NameZh, item.SubType, firstSummaryLine(item.Description, 90))
	if item.SubType == "" {
		taglineZh = fmt.Sprintf("[%s] %s", mapping.NameZh, firstSummaryLine(item.Description, 95))
	}

	now := time.Now().UTC()
	var pubAt *time.Time
	if targetStatus == "published" {
		pubAt = &now
	}

	var newID int64
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO games (
			title, title_en, slug, tagline, tagline_en, description, description_en,
			controls_hint, controls_hint_en, developer, version,
			category_id, tags, tags_en, cover_url, source_type, provider, external_id,
			play_url, aspect_ratio, input_modes, mobile_friendly, orientation,
			status, featured, sort_order, health_status, health_detail, last_checked_at,
			external_trend_score, trend_reason,
			published_at, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7,
			$8, $9, 'GameDistribution', '1.0',
			$10, $11, $12, $13, 'external', 'gamedistribution', $14,
			$15, $16, $17, $18, $19,
			$20, FALSE, 65, 'ok', 'Google 趋势自动发现并体检通过', $21,
			$22, $23,
			$24, $21, $21
		) RETURNING id
	`,
		item.Title, item.Title, slug,
		taglineZh, taglineEn,
		item.Description, item.Description,
		item.Instructions, item.Instructions,
		catID, item.Tags, item.Tags, item.CoverURL, item.Md5,
		item.PlayURL, item.AspectRatio, inputModes, item.MobileFriendly, item.Orientation,
		targetStatus, now, score, reason, pubAt,
	).Scan(&newID)
	if err != nil {
		return nil, err
	}
	return s.GetGameByID(ctx, newID)
}

func (s *Store) CountPublishedGames(ctx context.Context) (int, error) {
	var cnt int
	err := s.Pool.QueryRow(ctx, `SELECT COUNT(*)::INT FROM games WHERE status = 'published'`).Scan(&cnt)
	return cnt, err
}

func (s *Store) InsertTrendRun(ctx context.Context, run models.TrendRun) (int64, error) {
	detailsBytes, err := json.Marshal(run.Details)
	if err != nil {
		return 0, err
	}
	if run.ProvidersUsed == nil {
		run.ProvidersUsed = []string{}
	}
	var id int64
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO trend_runs (
			trigger_type, actor, status, providers_used,
			signal_count, banner_updated, discovered_count,
			summary, details, started_at, finished_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
		RETURNING id
	`,
		run.TriggerType, run.Actor, run.Status, run.ProvidersUsed,
		run.SignalCount, run.BannerUpdated, run.DiscoveredCount,
		run.Summary, string(detailsBytes), run.StartedAt, run.FinishedAt,
	).Scan(&id)
	return id, err
}

func (s *Store) ListRecentTrendRuns(ctx context.Context, limit int) ([]models.TrendRun, error) {
	if limit <= 0 || limit > 50 {
		limit = 15
	}
	rows, err := s.Pool.Query(ctx, `
		SELECT
			id, trigger_type, actor, status, providers_used,
			signal_count, banner_updated, discovered_count,
			summary, details, started_at, finished_at
		FROM trend_runs
		ORDER BY started_at DESC, id DESC
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.TrendRun, 0)
	for rows.Next() {
		var r models.TrendRun
		var detailsBytes []byte
		if err := rows.Scan(
			&r.ID, &r.TriggerType, &r.Actor, &r.Status, &r.ProvidersUsed,
			&r.SignalCount, &r.BannerUpdated, &r.DiscoveredCount,
			&r.Summary, &detailsBytes, &r.StartedAt, &r.FinishedAt,
		); err != nil {
			return nil, err
		}
		if r.ProvidersUsed == nil {
			r.ProvidersUsed = []string{}
		}
		if len(detailsBytes) > 0 {
			_ = json.Unmarshal(detailsBytes, &r.Details)
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func (s *Store) GetLastTrendRunTime(ctx context.Context) (*time.Time, error) {
	var t time.Time
	err := s.Pool.QueryRow(ctx, `SELECT started_at FROM trend_runs ORDER BY started_at DESC, id DESC LIMIT 1`).Scan(&t)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *Store) ListTrendDraftCandidates(ctx context.Context, limit int) ([]models.Game, error) {
	if limit <= 0 || limit > 100 {
		limit = 24
	}
	rows, err := s.Pool.Query(ctx, fmt.Sprintf(`
		SELECT %s
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		WHERE g.status = 'draft' AND g.trend_reason <> ''
		ORDER BY g.external_trend_score DESC, g.updated_at DESC
		LIMIT $1
	`, gameSelectCols), limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.Game, 0)
	for rows.Next() {
		g, err := s.scanGame(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *g)
	}
	return out, rows.Err()
}
