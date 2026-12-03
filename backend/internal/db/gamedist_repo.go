package db

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/models"
)

func (s *Store) GetExistingGDExternalIDs(ctx context.Context, md5s []string) (map[string]bool, error) {
	res := make(map[string]bool, len(md5s))
	if len(md5s) == 0 {
		return res, nil
	}
	rows, err := s.Pool.Query(ctx,
		`SELECT external_id FROM games WHERE provider = 'gamedistribution' AND external_id = ANY($1)`,
		md5s,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err == nil {
			res[id] = true
		}
	}
	return res, rows.Err()
}

func (s *Store) EnsureCategoryByMapping(ctx context.Context, m gamedist.CategoryMapping) (int64, error) {
	var id int64
	err := s.Pool.QueryRow(ctx, `SELECT id FROM categories WHERE slug = $1`, m.Slug).Scan(&id)
	if err == nil {
		return id, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return 0, err
	}
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO categories (name, name_en, slug, description, description_en, accent_color, sort_order)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
		RETURNING id
	`, m.NameZh, m.NameEn, m.Slug, m.DescZh, m.DescEn, m.Accent, m.Order).Scan(&id)
	return id, err
}

func firstSummaryLine(desc string, maxRunes int) string {
	cleaned := strings.ReplaceAll(strings.TrimSpace(desc), "\n", " ")
	cleaned = strings.Join(strings.Fields(cleaned), " ")
	runes := []rune(cleaned)
	if len(runes) <= maxRunes {
		return cleaned
	}
	return string(runes[:maxRunes]) + "..."
}

func (s *Store) UpsertGameDistributionItems(
	ctx context.Context,
	items []gamedist.PreviewItem,
	autoPublish bool,
	featureCount int,
	actor string,
) (*models.GDSyncResult, error) {
	out := &models.GDSyncResult{
		Fetched: len(items),
		Games:   make([]models.Game, 0, len(items)),
	}
	status := "draft"
	if autoPublish {
		status = "published"
	}
	now := time.Now().UTC()

	for idx, item := range items {
		mapping := gamedist.MapCategory(item.Categories)
		catID, err := s.EnsureCategoryByMapping(ctx, mapping)
		if err != nil {
			continue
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
		featured := idx < featureCount

		var existingID int64
		err = s.Pool.QueryRow(ctx,
			`SELECT id FROM games WHERE provider = 'gamedistribution' AND external_id = $1`,
			item.Md5,
		).Scan(&existingID)

		if err == nil {
			_, uErr := s.Pool.Exec(ctx, `
				UPDATE games SET
					cover_url = $1, play_url = $2, mobile_friendly = $3,
					input_modes = $4, aspect_ratio = $5, orientation = $6,
					health_status = 'ok', health_detail = 'GameDistribution 官方 CDN 源正常',
					last_checked_at = $7, updated_at = $7
				WHERE id = $8`,
				item.CoverURL, item.PlayURL, item.MobileFriendly,
				inputModes, item.AspectRatio, item.Orientation, now, existingID,
			)
			if uErr == nil {
				out.Updated++
				if g, gErr := s.GetGameByID(ctx, existingID); gErr == nil && g != nil {
					out.Games = append(out.Games, *g)
				}
			}
			continue
		}

		slug, err := s.ensureUniqueSlug(ctx, item.Title, nil)
		if err != nil {
			continue
		}
		var pubAt *time.Time
		if status == "published" {
			t := now
			pubAt = &t
		}
		sortOrder := 70 - (idx % 30)

		var newID int64
		err = s.Pool.QueryRow(ctx, `
			INSERT INTO games (
				title, title_en, slug, tagline, tagline_en, description, description_en,
				controls_hint, controls_hint_en, developer, version,
				category_id, tags, tags_en, cover_url, source_type, provider, external_id,
				play_url, aspect_ratio, input_modes, mobile_friendly, orientation,
				status, featured, sort_order, health_status, health_detail, last_checked_at,
				published_at, created_at, updated_at
			) VALUES (
				$1, $2, $3, $4, $5, $6, $7,
				$8, $9, 'GameDistribution', '1.0',
				$10, $11, $12, $13, 'external', 'gamedistribution', $14,
				$15, $16, $17, $18, $19,
				$20, $21, $22, 'ok', 'GameDistribution 官方 CDN 源正常', $23,
				$24, $23, $23
			) RETURNING id`,
			item.Title, item.Title, slug,
			taglineZh, taglineEn,
			item.Description, item.Description,
			item.Instructions, item.Instructions,
			catID, item.Tags, item.Tags, item.CoverURL, item.Md5,
			item.PlayURL, item.AspectRatio, inputModes, item.MobileFriendly, item.Orientation,
			status, featured, sortOrder, now, pubAt,
		).Scan(&newID)
		if err == nil {
			out.Imported++
			if g, gErr := s.GetGameByID(ctx, newID); gErr == nil && g != nil {
				out.Games = append(out.Games, *g)
			}
		}
	}

	_ = s.AddAuditLog(ctx, actor, "同步 GameDistribution 片源", "gamedistribution",
		fmt.Sprintf("新增 %d 款 / 更新 %d 款", out.Imported, out.Updated),
		fmt.Sprintf("从 GameDistribution 官方目录拉取 %d 款 HTML5 游戏", out.Fetched))
	return out, nil
}
