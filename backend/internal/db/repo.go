package db

import (
	"context"
	"errors"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/models"
	"github.com/playdock/game-hub-backend/internal/uploads"
)

var (
	hexColorRe    = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	digitsOnlyRe  = regexp.MustCompile(`^\d+$`)
	validStatuses = map[string]bool{"draft": true, "published": true, "archived": true}
	validRatios   = map[string]bool{"16:9": true, "4:3": true, "1:1": true, "auto": true}
	validOrients  = map[string]bool{"landscape": true, "portrait": true, "any": true}
	validInputs   = map[string]bool{"keyboard": true, "mouse": true, "touch": true, "gamepad": true}
)

func (s *Store) VerifyAdmin(ctx context.Context, username, password string) (bool, error) {
	var hash string
	err := s.Pool.QueryRow(ctx, `SELECT password_hash FROM admins WHERE username = $1`, username).Scan(&hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return auth.VerifyPassword(password, hash), nil
}

func (s *Store) ListCategories(ctx context.Context) ([]models.Category, error) {
	rows, err := s.Pool.Query(ctx, `
		SELECT
			c.id, c.name, c.name_en, c.slug, c.description, c.description_en, c.accent_color, c.sort_order,
			COUNT(g.id)::INT AS game_count,
			COALESCE(SUM(CASE WHEN g.status = 'published' THEN 1 ELSE 0 END), 0)::INT AS published_count,
			c.created_at
		FROM categories c
		LEFT JOIN games g ON g.category_id = c.id
		GROUP BY c.id
		ORDER BY c.sort_order ASC, c.id ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Category, 0)
	for rows.Next() {
		var c models.Category
		if err := rows.Scan(
			&c.ID, &c.Name, &c.NameEn, &c.Slug, &c.Description, &c.DescriptionEn, &c.AccentColor,
			&c.SortOrder, &c.GameCount, &c.PublishedCount, &c.CreatedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, c)
	}
	return items, rows.Err()
}

func (s *Store) GetCategoryByID(ctx context.Context, id int64) (*models.Category, error) {
	var c models.Category
	err := s.Pool.QueryRow(ctx, `
		SELECT
			c.id, c.name, c.name_en, c.slug, c.description, c.description_en, c.accent_color, c.sort_order,
			COUNT(g.id)::INT AS game_count,
			COALESCE(SUM(CASE WHEN g.status = 'published' THEN 1 ELSE 0 END), 0)::INT AS published_count,
			c.created_at
		FROM categories c
		LEFT JOIN games g ON g.category_id = c.id
		WHERE c.id = $1
		GROUP BY c.id
	`, id).Scan(
		&c.ID, &c.Name, &c.NameEn, &c.Slug, &c.Description, &c.DescriptionEn, &c.AccentColor,
		&c.SortOrder, &c.GameCount, &c.PublishedCount, &c.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func (s *Store) CreateCategory(ctx context.Context, input models.CategoryInput, actor string) (*models.Category, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" {
		return nil, errors.New("分类名称不能为空")
	}
	slugSource := strings.TrimSpace(input.Slug)
	if slugSource == "" {
		slugSource = input.NameEn
		if strings.TrimSpace(slugSource) == "" {
			slugSource = name
		}
	}
	slug := uploads.SanitizeSlug(slugSource, "cat")
	accent := "#1E5EFF"
	if hexColorRe.MatchString(strings.TrimSpace(input.AccentColor)) {
		accent = strings.TrimSpace(input.AccentColor)
	}
	sortOrder := 50
	if input.SortOrder != nil {
		sortOrder = *input.SortOrder
	}

	var id int64
	if err := s.Pool.QueryRow(ctx,
		`INSERT INTO categories (name, name_en, slug, description, description_en, accent_color, sort_order)
		 VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
		name, strings.TrimSpace(input.NameEn), slug, strings.TrimSpace(input.Description), strings.TrimSpace(input.DescriptionEn), accent, sortOrder,
	).Scan(&id); err != nil {
		return nil, fmt.Errorf("创建分类失败（名称或标识可能重复）: %w", err)
	}

	created, err := s.GetCategoryByID(ctx, id)
	if err != nil {
		return nil, err
	}
	_ = s.AddAuditLog(ctx, actor, "新增分类", "category", created.Name, fmt.Sprintf("创建分类 %s (%s)", created.Name, created.Slug))
	return created, nil
}

func (s *Store) UpdateCategory(ctx context.Context, id int64, input models.CategoryInput, actor string) (*models.Category, error) {
	existing, err := s.GetCategoryByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		name = existing.Name
	}
	slug := existing.Slug
	if strings.TrimSpace(input.Slug) != "" {
		slug = uploads.SanitizeSlug(input.Slug, "cat")
	}
	accent := existing.AccentColor
	if hexColorRe.MatchString(strings.TrimSpace(input.AccentColor)) {
		accent = strings.TrimSpace(input.AccentColor)
	}
	sortOrder := existing.SortOrder
	if input.SortOrder != nil {
		sortOrder = *input.SortOrder
	}

	if _, err := s.Pool.Exec(ctx,
		`UPDATE categories SET name = $1, name_en = $2, slug = $3, description = $4, description_en = $5, accent_color = $6, sort_order = $7 WHERE id = $8`,
		name, strings.TrimSpace(input.NameEn), slug, strings.TrimSpace(input.Description), strings.TrimSpace(input.DescriptionEn), accent, sortOrder, id,
	); err != nil {
		return nil, fmt.Errorf("更新分类失败: %w", err)
	}

	updated, err := s.GetCategoryByID(ctx, id)
	if err != nil {
		return nil, err
	}
	_ = s.AddAuditLog(ctx, actor, "更新分类", "category", updated.Name, fmt.Sprintf("更新分类配置 (%s)", updated.Slug))
	return updated, nil
}

func (s *Store) DeleteCategory(ctx context.Context, id int64, actor string) (bool, error) {
	existing, err := s.GetCategoryByID(ctx, id)
	if err != nil || existing == nil {
		return false, err
	}
	if _, err := s.Pool.Exec(ctx, `DELETE FROM categories WHERE id = $1`, id); err != nil {
		return false, err
	}
	_ = s.AddAuditLog(ctx, actor, "删除分类", "category", existing.Name, fmt.Sprintf("已移除分类 %s", existing.Name))
	return true, nil
}

const gameSelectCols = `
	g.id, g.title, g.title_en, g.slug, g.tagline, g.tagline_en, g.description, g.description_en,
	g.controls_hint, g.controls_hint_en,
	g.developer, g.version, g.category_id, c.name, c.name_en, c.slug, c.accent_color,
	g.tags, g.tags_en, g.cover_url, g.source_type, g.provider, g.external_id, g.play_url, g.bundle_dir, g.aspect_ratio,
	g.input_modes, g.mobile_friendly, g.orientation,
	g.status, g.featured, g.sort_order, g.play_count, g.rating_sum, g.rating_count,
	g.health_status, g.health_detail, g.last_checked_at,
	COALESCE((SELECT COUNT(*)::INT FROM game_reports r WHERE r.game_id = g.id AND r.status = 'open'), 0) AS open_reports_count,
	g.trend_keywords, g.external_trend_score, g.trend_reason, g.trend_pinned, g.banner_rank, g.banner_last_shown_at,
	g.published_at, g.created_at, g.updated_at
`

func (s *Store) scanGame(row pgx.Row) (*models.Game, error) {
	var g models.Game
	var ratingSum int64
	err := row.Scan(
		&g.ID, &g.Title, &g.TitleEn, &g.Slug, &g.Tagline, &g.TaglineEn, &g.Description, &g.DescriptionEn,
		&g.ControlsHint, &g.ControlsHintEn,
		&g.Developer, &g.Version, &g.CategoryID, &g.CategoryName, &g.CategoryNameEn, &g.CategorySlug, &g.CategoryAccent,
		&g.Tags, &g.TagsEn, &g.CoverURL, &g.SourceType, &g.Provider, &g.ExternalID, &g.PlayURL, &g.BundleDir, &g.AspectRatio,
		&g.InputModes, &g.MobileFriendly, &g.Orientation,
		&g.Status, &g.Featured, &g.SortOrder, &g.PlayCount, &ratingSum, &g.RatingCount,
		&g.HealthStatus, &g.HealthDetail, &g.LastCheckedAt,
		&g.OpenReportsCount,
		&g.TrendKeywords, &g.ExternalTrendScore, &g.TrendReason, &g.TrendPinned, &g.BannerRank, &g.BannerLastShownAt,
		&g.PublishedAt, &g.CreatedAt, &g.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	if g.Tags == nil {
		g.Tags = []string{}
	}
	if g.TagsEn == nil {
		g.TagsEn = []string{}
	}
	if g.InputModes == nil {
		g.InputModes = []string{}
	}
	if g.TrendKeywords == nil {
		g.TrendKeywords = []string{}
	}
	if g.RatingCount > 0 {
		g.RatingAvg = math.Round((float64(ratingSum)/float64(g.RatingCount))*10) / 10
	}
	g.SandboxURL = s.resolveSandboxURL(g.SourceType, g.PlayURL)
	return &g, nil
}

func (s *Store) ListGames(ctx context.Context, q models.GameListQuery) (*models.GameListResponse, error) {
	var conds []string
	var args []any
	argIdx := 1

	addCond := func(clause string, val any) {
		conds = append(conds, fmt.Sprintf(clause, argIdx))
		args = append(args, val)
		argIdx++
	}

	if q.Status != "" && q.Status != "all" {
		addCond("g.status = $%d", q.Status)
	}
	if q.Category != "" && q.Category != "all" {
		if digitsOnlyRe.MatchString(q.Category) {
			idVal, _ := strconv.ParseInt(q.Category, 10, 64)
			addCond("g.category_id = $%d", idVal)
		} else {
			addCond("c.slug = $%d", q.Category)
		}
	}
	if q.SourceType == "hosted" || q.SourceType == "external" {
		addCond("g.source_type = $%d", q.SourceType)
	}
	if q.Provider != "" && q.Provider != "all" {
		addCond("g.provider = $%d", q.Provider)
	}
	if q.MobileOnly {
		conds = append(conds, "g.mobile_friendly = TRUE")
	}
	if q.InputMode != "" && validInputs[q.InputMode] {
		addCond("$%d = ANY(g.input_modes)", q.InputMode)
	}
	if q.HealthStatus != "" && q.HealthStatus != "all" {
		addCond("g.health_status = $%d", q.HealthStatus)
	}
	if q.Featured != nil {
		addCond("g.featured = $%d", *q.Featured)
	}
	if strings.TrimSpace(q.Tag) != "" {
		tagVal := strings.TrimSpace(q.Tag)
		conds = append(conds, fmt.Sprintf("($%d = ANY(g.tags) OR $%d = ANY(g.tags_en))", argIdx, argIdx))
		args = append(args, tagVal)
		argIdx++
	}
	if strings.TrimSpace(q.Q) != "" {
		pattern := "%" + strings.TrimSpace(q.Q) + "%"
		conds = append(conds, fmt.Sprintf(
			"(g.title ILIKE $%d OR g.title_en ILIKE $%d OR g.tagline ILIKE $%d OR g.tagline_en ILIKE $%d OR g.description ILIKE $%d OR g.description_en ILIKE $%d OR g.developer ILIKE $%d OR g.slug ILIKE $%d OR array_to_string(g.tags, ',') ILIKE $%d OR array_to_string(g.tags_en, ',') ILIKE $%d)",
			argIdx, argIdx, argIdx, argIdx, argIdx, argIdx, argIdx, argIdx, argIdx, argIdx,
		))
		args = append(args, pattern)
		argIdx++
	}

	whereClause := ""
	if len(conds) > 0 {
		whereClause = "WHERE " + strings.Join(conds, " AND ")
	}

	orderBy := "g.featured DESC, g.sort_order DESC, g.play_count DESC, g.id DESC"
	switch q.Sort {
	case "banner":
		orderBy = "CASE WHEN g.banner_rank > 0 THEN 0 ELSE 1 END ASC, g.banner_rank ASC, g.trend_pinned DESC, g.external_trend_score DESC, g.sort_order DESC, g.id DESC"
	case "newest":
		orderBy = "COALESCE(g.published_at, g.created_at) DESC, g.id DESC"
	case "rating":
		orderBy = "CASE WHEN g.rating_count > 0 THEN g.rating_sum::DOUBLE PRECISION / g.rating_count ELSE 0 END DESC, g.rating_count DESC, g.play_count DESC"
	case "plays":
		orderBy = "g.play_count DESC, g.id DESC"
	case "updated":
		orderBy = "g.updated_at DESC, g.id DESC"
	}

	page := q.Page
	if page < 1 {
		page = 1
	}
	pageSize := q.PageSize
	if pageSize < 1 {
		pageSize = 12
	}
	if pageSize > 100 {
		pageSize = 100
	}
	offset := (page - 1) * pageSize

	var total int
	countSQL := fmt.Sprintf(`
		SELECT COUNT(*)::INT
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		%s
	`, whereClause)
	if err := s.Pool.QueryRow(ctx, countSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	listSQL := fmt.Sprintf(`
		SELECT %s
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		%s
		ORDER BY %s
		LIMIT $%d OFFSET $%d
	`, gameSelectCols, whereClause, orderBy, argIdx, argIdx+1)
	args = append(args, pageSize, offset)

	rows, err := s.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Game, 0)
	for rows.Next() {
		g, err := s.scanGame(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, *g)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(pageSize)))
	if totalPages < 1 {
		totalPages = 1
	}

	return &models.GameListResponse{
		Items:      items,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}

func (s *Store) GetGameBySlug(ctx context.Context, slug string) (*models.Game, error) {
	row := s.Pool.QueryRow(ctx, fmt.Sprintf(`
		SELECT %s
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		WHERE g.slug = $1
	`, gameSelectCols), slug)
	g, err := s.scanGame(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return g, err
}

func (s *Store) GetGameByID(ctx context.Context, id int64) (*models.Game, error) {
	row := s.Pool.QueryRow(ctx, fmt.Sprintf(`
		SELECT %s
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		WHERE g.id = $1
	`, gameSelectCols), id)
	g, err := s.scanGame(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return g, err
}

func (s *Store) GetPublishedGamesBySlugs(ctx context.Context, slugs []string) ([]models.Game, error) {
	if len(slugs) == 0 {
		return []models.Game{}, nil
	}
	rows, err := s.Pool.Query(ctx, fmt.Sprintf(`
		SELECT %s
		FROM games g
		LEFT JOIN categories c ON c.id = g.category_id
		WHERE g.status = 'published' AND g.slug = ANY($1)
	`, gameSelectCols), slugs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	bySlug := make(map[string]models.Game, len(slugs))
	for rows.Next() {
		g, err := s.scanGame(rows)
		if err != nil {
			return nil, err
		}
		bySlug[g.Slug] = *g
	}
	ordered := make([]models.Game, 0, len(bySlug))
	for _, sl := range slugs {
		if g, ok := bySlug[sl]; ok {
			ordered = append(ordered, g)
		}
	}
	return ordered, rows.Err()
}

func (s *Store) ensureUniqueSlug(ctx context.Context, desired string, excludeID *int64) (string, error) {
	base := uploads.SanitizeSlug(desired, "game")
	candidate := base
	for i := 2; i < 500; i++ {
		var existingID int64
		err := s.Pool.QueryRow(ctx, `SELECT id FROM games WHERE slug = $1`, candidate).Scan(&existingID)
		if errors.Is(err, pgx.ErrNoRows) {
			return candidate, nil
		}
		if err != nil {
			return "", err
		}
		if excludeID != nil && existingID == *excludeID {
			return candidate, nil
		}
		candidate = fmt.Sprintf("%s-%d", base, i)
	}
	return fmt.Sprintf("%s-%d", base, time.Now().Unix()), nil
}

func normalizeStringSlice(items []string, limit int, allowed map[string]bool) []string {
	seen := map[string]bool{}
	out := make([]string, 0, len(items))
	for _, raw := range items {
		t := strings.TrimSpace(raw)
		if t == "" || seen[t] {
			continue
		}
		if allowed != nil && !allowed[t] {
			continue
		}
		seen[t] = true
		out = append(out, t)
		if len(out) >= limit {
			break
		}
	}
	return out
}

func (s *Store) resolveCategoryID(ctx context.Context, input models.GameInput) *int64 {
	if input.CategoryID != nil {
		return input.CategoryID
	}
	if strings.TrimSpace(input.CategorySlug) != "" {
		var id int64
		if err := s.Pool.QueryRow(ctx, `SELECT id FROM categories WHERE slug = $1 OR name = $1 LIMIT 1`, strings.TrimSpace(input.CategorySlug)).Scan(&id); err == nil {
			return &id
		}
	}
	return nil
}

func (s *Store) CreateGame(ctx context.Context, input models.GameInput, actor string) (*models.Game, error) {
	title := strings.TrimSpace(input.Title)
	if title == "" {
		return nil, errors.New("游戏名称不能为空")
	}
	playURL := strings.TrimSpace(input.PlayURL)
	if playURL == "" {
		return nil, errors.New("请上传游戏包或填写有效的游戏运行地址")
	}
	coverURL := strings.TrimSpace(input.CoverURL)
	if coverURL == "" {
		return nil, errors.New("请上传或生成游戏封面图")
	}

	slugSeed := strings.TrimSpace(input.Slug)
	if slugSeed == "" {
		slugSeed = title
	}
	slug, err := s.ensureUniqueSlug(ctx, slugSeed, nil)
	if err != nil {
		return nil, err
	}

	status := strings.TrimSpace(input.Status)
	if !validStatuses[status] {
		status = "draft"
	}
	sourceType := "hosted"
	if input.SourceType == "external" {
		sourceType = "external"
	}
	ratio := input.AspectRatio
	if !validRatios[ratio] {
		ratio = "16:9"
	}
	orientation := input.Orientation
	if !validOrients[orientation] {
		orientation = "landscape"
	}
	dev := strings.TrimSpace(input.Developer)
	if dev == "" {
		dev = "独立开发者"
	}
	ver := strings.TrimSpace(input.Version)
	if ver == "" {
		ver = "1.0.0"
	}
	sortOrder := 50
	if input.SortOrder != nil {
		sortOrder = *input.SortOrder
	}
	tags := normalizeStringSlice(input.Tags, 12, nil)
	tagsEn := normalizeStringSlice(input.TagsEn, 12, nil)
	inputModes := normalizeStringSlice(input.InputModes, 4, validInputs)
	if len(inputModes) == 0 {
		inputModes = []string{"keyboard", "mouse"}
	}
	mobileFriendly := input.MobileFriendly
	for _, m := range inputModes {
		if m == "touch" {
			mobileFriendly = true
		}
	}

	catID := s.resolveCategoryID(ctx, input)
	now := time.Now().UTC()
	var pubAt *time.Time
	if status == "published" {
		t := now
		pubAt = &t
	}

	var id int64
	if err := s.Pool.QueryRow(ctx, `
		INSERT INTO games (
			title, title_en, slug, tagline, tagline_en, description, description_en,
			controls_hint, controls_hint_en, developer, version,
			category_id, tags, tags_en, cover_url, source_type, play_url, bundle_dir,
			aspect_ratio, input_modes, mobile_friendly, orientation,
			status, featured, sort_order, published_at, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7,
			$8, $9, $10, $11,
			$12, $13, $14, $15, $16, $17, $18,
			$19, $20, $21, $22,
			$23, $24, $25, $26, $27, $27
		) RETURNING id`,
		title, strings.TrimSpace(input.TitleEn), slug,
		strings.TrimSpace(input.Tagline), strings.TrimSpace(input.TaglineEn),
		strings.TrimSpace(input.Description), strings.TrimSpace(input.DescriptionEn),
		strings.TrimSpace(input.ControlsHint), strings.TrimSpace(input.ControlsHintEn),
		dev, ver,
		catID, tags, tagsEn, coverURL, sourceType, playURL, input.BundleDir,
		ratio, inputModes, mobileFriendly, orientation,
		status, input.Featured, sortOrder, pubAt, now,
	).Scan(&id); err != nil {
		return nil, err
	}

	created, err := s.GetGameByID(ctx, id)
	if err != nil {
		return nil, err
	}
	action := "创建游戏草稿"
	if status == "published" {
		action = "上架新游戏"
	}
	_ = s.AddAuditLog(ctx, actor, action, "game", created.Title,
		fmt.Sprintf("slug: %s，来源: %s", created.Slug, created.SourceType))
	return created, nil
}

func (s *Store) UpdateGame(ctx context.Context, id int64, input models.GameInput, actor string) (*models.Game, error) {
	existing, err := s.GetGameByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}

	title := strings.TrimSpace(input.Title)
	if title == "" {
		title = existing.Title
	}
	slug := existing.Slug
	if strings.TrimSpace(input.Slug) != "" && strings.TrimSpace(input.Slug) != existing.Slug {
		slug, err = s.ensureUniqueSlug(ctx, input.Slug, &id)
		if err != nil {
			return nil, err
		}
	}
	status := existing.Status
	if validStatuses[input.Status] {
		status = input.Status
	}
	sourceType := existing.SourceType
	if input.SourceType == "hosted" || input.SourceType == "external" {
		sourceType = input.SourceType
	}
	ratio := existing.AspectRatio
	if validRatios[input.AspectRatio] {
		ratio = input.AspectRatio
	}
	orientation := existing.Orientation
	if validOrients[input.Orientation] {
		orientation = input.Orientation
	}
	dev := strings.TrimSpace(input.Developer)
	if dev == "" {
		dev = existing.Developer
	}
	ver := strings.TrimSpace(input.Version)
	if ver == "" {
		ver = existing.Version
	}
	coverURL := strings.TrimSpace(input.CoverURL)
	if coverURL == "" {
		coverURL = existing.CoverURL
	}
	playURL := strings.TrimSpace(input.PlayURL)
	if playURL == "" {
		playURL = existing.PlayURL
	}
	sortOrder := existing.SortOrder
	if input.SortOrder != nil {
		sortOrder = *input.SortOrder
	}
	tags := normalizeStringSlice(input.Tags, 12, nil)
	tagsEn := normalizeStringSlice(input.TagsEn, 12, nil)
	inputModes := normalizeStringSlice(input.InputModes, 4, validInputs)
	if len(inputModes) == 0 {
		inputModes = existing.InputModes
	}
	bundleDir := existing.BundleDir
	if input.BundleDir != nil {
		bundleDir = input.BundleDir
	}
	if sourceType == "external" {
		bundleDir = nil
	}

	now := time.Now().UTC()
	pubAt := existing.PublishedAt
	if status == "published" && pubAt == nil {
		t := now
		pubAt = &t
	}

	if _, err := s.Pool.Exec(ctx, `
		UPDATE games SET
			title = $1, title_en = $2, slug = $3, tagline = $4, tagline_en = $5,
			description = $6, description_en = $7, controls_hint = $8, controls_hint_en = $9,
			developer = $10, version = $11, category_id = $12, tags = $13, tags_en = $14, cover_url = $15,
			source_type = $16, play_url = $17, bundle_dir = $18, aspect_ratio = $19,
			input_modes = $20, mobile_friendly = $21, orientation = $22,
			status = $23, featured = $24, sort_order = $25, published_at = $26, updated_at = $27
		WHERE id = $28`,
		title, strings.TrimSpace(input.TitleEn), slug,
		strings.TrimSpace(input.Tagline), strings.TrimSpace(input.TaglineEn),
		strings.TrimSpace(input.Description), strings.TrimSpace(input.DescriptionEn),
		strings.TrimSpace(input.ControlsHint), strings.TrimSpace(input.ControlsHintEn),
		dev, ver, input.CategoryID, tags, tagsEn, coverURL,
		sourceType, playURL, bundleDir, ratio,
		inputModes, input.MobileFriendly, orientation,
		status, input.Featured, sortOrder, pubAt, now, id,
	); err != nil {
		return nil, err
	}

	updated, err := s.GetGameByID(ctx, id)
	if err != nil {
		return nil, err
	}
	_ = s.AddAuditLog(ctx, actor, "编辑游戏", "game", updated.Title,
		fmt.Sprintf("版本 %s，状态: %s", updated.Version, updated.Status))
	return updated, nil
}

func (s *Store) UpdateGameStatus(ctx context.Context, id int64, status, actor string) (*models.Game, error) {
	existing, err := s.GetGameByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}
	now := time.Now().UTC()
	pubAt := existing.PublishedAt
	if status == "published" && pubAt == nil {
		t := now
		pubAt = &t
	}
	if _, err := s.Pool.Exec(ctx,
		`UPDATE games SET status = $1, published_at = $2, updated_at = $3 WHERE id = $4`,
		status, pubAt, now, id,
	); err != nil {
		return nil, err
	}
	updated, err := s.GetGameByID(ctx, id)
	if err != nil {
		return nil, err
	}
	labels := map[string]string{"published": "发布上架", "draft": "退回草稿", "archived": "下架游戏"}
	_ = s.AddAuditLog(ctx, actor, labels[status], "game", updated.Title, fmt.Sprintf("状态变更为 %s", status))
	return updated, nil
}

func (s *Store) UpdateGameFeatured(ctx context.Context, id int64, featured bool, actor string) (*models.Game, error) {
	existing, err := s.GetGameByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}
	if _, err := s.Pool.Exec(ctx,
		`UPDATE games SET featured = $1, updated_at = NOW() WHERE id = $2`,
		featured, id,
	); err != nil {
		return nil, err
	}
	updated, err := s.GetGameByID(ctx, id)
	if err != nil {
		return nil, err
	}
	action := "取消首页精选"
	if featured {
		action = "设为首页精选"
	}
	_ = s.AddAuditLog(ctx, actor, action, "game", updated.Title, action)
	return updated, nil
}

func (s *Store) UpdateGameTrendPin(ctx context.Context, id int64, pinned bool, actor string) (*models.Game, error) {
	existing, err := s.GetGameByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}
	if pinned {
		_, err = s.Pool.Exec(ctx,
			`UPDATE games SET trend_pinned = TRUE, featured = TRUE, updated_at = NOW() WHERE id = $1`,
			id,
		)
	} else {
		_, err = s.Pool.Exec(ctx,
			`UPDATE games SET trend_pinned = FALSE, updated_at = NOW() WHERE id = $1`,
			id,
		)
	}
	if err != nil {
		return nil, err
	}
	updated, err := s.GetGameByID(ctx, id)
	if err != nil {
		return nil, err
	}
	action := "取消 Banner 趋势锁定"
	if pinned {
		action = "锁定首页 Banner 席位"
	}
	_ = s.AddAuditLog(ctx, actor, action, "game", updated.Title, action)
	return updated, nil
}

func (s *Store) DeleteGame(ctx context.Context, id int64, actor string) (*models.Game, error) {
	existing, err := s.GetGameByID(ctx, id)
	if err != nil || existing == nil {
		return nil, err
	}
	if _, err := s.Pool.Exec(ctx, `DELETE FROM games WHERE id = $1`, id); err != nil {
		return nil, err
	}
	_ = s.AddAuditLog(ctx, actor, "删除游戏", "game", existing.Title, fmt.Sprintf("已永久删除 (%s)", existing.Slug))
	return existing, nil
}

// BatchUpdateGames executes P0 batch actions inside a transaction.
func (s *Store) BatchUpdateGames(ctx context.Context, input models.BatchActionInput, actor string) (int64, []*string, error) {
	if len(input.IDs) == 0 {
		return 0, nil, errors.New("请至少选择一款游戏")
	}

	tx, err := s.Pool.Begin(ctx)
	if err != nil {
		return 0, nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var affected int64
	var deletedBundles []*string
	actionLabel := ""

	switch input.Action {
	case "publish":
		tag, err := tx.Exec(ctx,
			`UPDATE games SET status = 'published', published_at = COALESCE(published_at, NOW()), updated_at = NOW() WHERE id = ANY($1)`,
			input.IDs,
		)
		if err != nil {
			return 0, nil, err
		}
		affected = tag.RowsAffected()
		actionLabel = "批量发布上架"
	case "archive":
		tag, err := tx.Exec(ctx,
			`UPDATE games SET status = 'archived', updated_at = NOW() WHERE id = ANY($1)`,
			input.IDs,
		)
		if err != nil {
			return 0, nil, err
		}
		affected = tag.RowsAffected()
		actionLabel = "批量下架"
	case "draft":
		tag, err := tx.Exec(ctx,
			`UPDATE games SET status = 'draft', updated_at = NOW() WHERE id = ANY($1)`,
			input.IDs,
		)
		if err != nil {
			return 0, nil, err
		}
		affected = tag.RowsAffected()
		actionLabel = "批量转为草稿"
	case "set_category":
		tag, err := tx.Exec(ctx,
			`UPDATE games SET category_id = $1, updated_at = NOW() WHERE id = ANY($2)`,
			input.CategoryID, input.IDs,
		)
		if err != nil {
			return 0, nil, err
		}
		affected = tag.RowsAffected()
		actionLabel = "批量修改分类"
	case "delete":
		rows, err := tx.Query(ctx, `SELECT bundle_dir FROM games WHERE id = ANY($1) AND bundle_dir IS NOT NULL`, input.IDs)
		if err != nil {
			return 0, nil, err
		}
		for rows.Next() {
			var b string
			if err := rows.Scan(&b); err == nil {
				cp := b
				deletedBundles = append(deletedBundles, &cp)
			}
		}
		rows.Close()
		tag, err := tx.Exec(ctx, `DELETE FROM games WHERE id = ANY($1)`, input.IDs)
		if err != nil {
			return 0, nil, err
		}
		affected = tag.RowsAffected()
		actionLabel = "批量删除游戏"
	default:
		return 0, nil, errors.New("不支持的批量操作类型")
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, nil, err
	}

	_ = s.AddAuditLog(ctx, actor, actionLabel, "batch", fmt.Sprintf("%d 款游戏", affected),
		fmt.Sprintf("批量操作：%s，共影响 %d 款游戏", input.Action, affected))
	return affected, deletedBundles, nil
}

func (s *Store) UpdateGameHealth(ctx context.Context, id int64, status, detail string) (*models.HealthCheckResult, error) {
	now := time.Now().UTC()
	tag, err := s.Pool.Exec(ctx,
		`UPDATE games SET health_status = $1, health_detail = $2, last_checked_at = $3 WHERE id = $4`,
		status, detail, now, id,
	)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, nil
	}
	return &models.HealthCheckResult{
		GameID:       id,
		HealthStatus: status,
		HealthDetail: detail,
		CheckedAt:    now,
	}, nil
}

func (s *Store) IncrementPlayCount(ctx context.Context, slug string) (int64, bool, error) {
	var count int64
	err := s.Pool.QueryRow(ctx,
		`UPDATE games SET play_count = play_count + 1 WHERE slug = $1 AND status = 'published' RETURNING play_count`,
		slug,
	).Scan(&count)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	return count, true, nil
}

func (s *Store) AddRating(ctx context.Context, slug string, score int) (float64, int64, bool, error) {
	if score < 1 {
		score = 1
	}
	if score > 5 {
		score = 5
	}
	var sum, count int64
	err := s.Pool.QueryRow(ctx,
		`UPDATE games SET rating_sum = rating_sum + $1, rating_count = rating_count + 1
		 WHERE slug = $2 AND status = 'published' RETURNING rating_sum, rating_count`,
		score, slug,
	).Scan(&sum, &count)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, 0, false, nil
	}
	if err != nil {
		return 0, 0, false, err
	}
	avg := math.Round((float64(sum)/float64(count))*10) / 10
	return avg, count, true, nil
}

// --- P0 Broken Game Reports ---

func (s *Store) CreateReport(ctx context.Context, slug string, input models.CreateReportInput, ua string) (*models.GameReport, error) {
	reason := strings.TrimSpace(input.Reason)
	if reason == "" {
		return nil, errors.New("请选择或填写异常原因")
	}
	var gameID int64
	var gameTitle string
	err := s.Pool.QueryRow(ctx,
		`SELECT id, title FROM games WHERE slug = $1`, slug,
	).Scan(&gameID, &gameTitle)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	var rep models.GameReport
	rep.GameID = gameID
	rep.GameTitle = gameTitle
	rep.GameSlug = slug
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO game_reports (game_id, reason, detail, reporter_ua, status)
		VALUES ($1, $2, $3, $4, 'open')
		RETURNING id, reason, detail, reporter_ua, status, admin_note, created_at, resolved_at`,
		gameID, reason, strings.TrimSpace(input.Detail), ua,
	).Scan(&rep.ID, &rep.Reason, &rep.Detail, &rep.ReporterUA, &rep.Status, &rep.AdminNote, &rep.CreatedAt, &rep.ResolvedAt)
	if err != nil {
		return nil, err
	}
	return &rep, nil
}

func (s *Store) ListReports(ctx context.Context, statusFilter string) ([]models.GameReport, error) {
	where := ""
	var args []any
	if statusFilter == "open" || statusFilter == "resolved" || statusFilter == "dismissed" {
		where = "WHERE r.status = $1"
		args = append(args, statusFilter)
	}

	rows, err := s.Pool.Query(ctx, fmt.Sprintf(`
		SELECT r.id, r.game_id, g.title, g.slug, r.reason, r.detail, r.reporter_ua,
		       r.status, r.admin_note, r.created_at, r.resolved_at
		FROM game_reports r
		JOIN games g ON g.id = r.game_id
		%s
		ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC
		LIMIT 200
	`, where), args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.GameReport, 0)
	for rows.Next() {
		var r models.GameReport
		if err := rows.Scan(
			&r.ID, &r.GameID, &r.GameTitle, &r.GameSlug, &r.Reason, &r.Detail, &r.ReporterUA,
			&r.Status, &r.AdminNote, &r.CreatedAt, &r.ResolvedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, r)
	}
	return items, rows.Err()
}

func (s *Store) UpdateReport(ctx context.Context, id int64, input models.UpdateReportInput, actor string) (*models.GameReport, error) {
	if input.Status != "open" && input.Status != "resolved" && input.Status != "dismissed" {
		return nil, errors.New("无效的工单状态")
	}
	var resolvedAt *time.Time
	if input.Status == "resolved" || input.Status == "dismissed" {
		t := time.Now().UTC()
		resolvedAt = &t
	}

	var r models.GameReport
	err := s.Pool.QueryRow(ctx, `
		UPDATE game_reports r
		SET status = $1, admin_note = $2, resolved_at = $3
		FROM games g
		WHERE r.id = $4 AND g.id = r.game_id
		RETURNING r.id, r.game_id, g.title, g.slug, r.reason, r.detail, r.reporter_ua,
		          r.status, r.admin_note, r.created_at, r.resolved_at`,
		input.Status, strings.TrimSpace(input.AdminNote), resolvedAt, id,
	).Scan(
		&r.ID, &r.GameID, &r.GameTitle, &r.GameSlug, &r.Reason, &r.Detail, &r.ReporterUA,
		&r.Status, &r.AdminNote, &r.CreatedAt, &r.ResolvedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	_ = s.AddAuditLog(ctx, actor, "处理异常工单", "report", r.GameTitle,
		fmt.Sprintf("工单 #%d 状态更新为 %s", r.ID, r.Status))
	return &r, nil
}

func (s *Store) GetAdminStats(ctx context.Context) (*models.AdminStats, error) {
	var st models.AdminStats
	st.SandboxOrigin = s.SandboxPublicURL
	err := s.Pool.QueryRow(ctx, `
		SELECT
			COUNT(*)::INT,
			COALESCE(SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN featured = TRUE AND status = 'published' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(play_count), 0)::BIGINT,
			COALESCE(SUM(CASE WHEN source_type = 'hosted' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN provider = 'gamedistribution' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN mobile_friendly = TRUE AND status = 'published' THEN 1 ELSE 0 END), 0)::INT,
			COALESCE(SUM(CASE WHEN health_status IN ('blocked', 'error') THEN 1 ELSE 0 END), 0)::INT
		FROM games
	`).Scan(
		&st.TotalGames, &st.PublishedGames, &st.DraftGames, &st.ArchivedGames,
		&st.FeaturedGames, &st.TotalPlays, &st.HostedGamesCount, &st.GameDistCount,
		&st.MobileFriendlyGames, &st.UnhealthyGames,
	)
	if err != nil {
		return nil, err
	}

	if err := s.Pool.QueryRow(ctx, `SELECT COUNT(*)::INT FROM categories`).Scan(&st.TotalCategories); err != nil {
		return nil, err
	}
	if err := s.Pool.QueryRow(ctx, `SELECT COUNT(*)::INT FROM game_reports WHERE status = 'open'`).Scan(&st.OpenReports); err != nil {
		return nil, err
	}
	return &st, nil
}

func (s *Store) AddAuditLog(ctx context.Context, actor, action, targetType, targetName, detail string) error {
	_, err := s.Pool.Exec(ctx,
		`INSERT INTO audit_logs (actor, action, target_type, target_name, detail) VALUES ($1, $2, $3, $4, $5)`,
		actor, action, targetType, targetName, detail,
	)
	return err
}

func (s *Store) ListAuditLogs(ctx context.Context, limit int) ([]models.AuditLog, error) {
	if limit < 1 || limit > 200 {
		limit = 60
	}
	rows, err := s.Pool.Query(ctx, `
		SELECT id, actor, action, target_type, target_name, detail, created_at
		FROM audit_logs
		ORDER BY id DESC
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.AuditLog, 0)
	for rows.Next() {
		var l models.AuditLog
		if err := rows.Scan(&l.ID, &l.Actor, &l.Action, &l.TargetType, &l.TargetName, &l.Detail, &l.CreatedAt); err != nil {
			return nil, err
		}
		items = append(items, l)
	}
	return items, rows.Err()
}
