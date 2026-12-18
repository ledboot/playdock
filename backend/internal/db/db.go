package db

import (
	"context"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/config"
	"github.com/playdock/game-hub-backend/internal/gamedist"
)

type Store struct {
	Pool             *pgxpool.Pool
	SandboxPublicURL string
}

func Connect(ctx context.Context, cfg config.Config) (*Store, error) {
	poolCfg, err := pgxpool.ParseConfig(cfg.DatabaseURL)
	if err != nil {
		return nil, fmt.Errorf("解析数据库连接字符串失败: %w", err)
	}
	poolCfg.MaxConns = 15
	poolCfg.MinConns = 2

	var pool *pgxpool.Pool
	for attempt := 1; attempt <= 20; attempt++ {
		pool, err = pgxpool.NewWithConfig(ctx, poolCfg)
		if err == nil {
			pingCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
			err = pool.Ping(pingCtx)
			cancel()
			if err == nil {
				break
			}
			pool.Close()
		}
		log.Printf("[db] waiting for PostgreSQL (attempt %d/20): %v", attempt, err)
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(1500 * time.Millisecond):
		}
	}
	if err != nil {
		return nil, fmt.Errorf("连接 PostgreSQL 失败: %w", err)
	}

	s := &Store{
		Pool:             pool,
		SandboxPublicURL: strings.TrimRight(cfg.SandboxPublicURL, "/"),
	}
	if err := s.migrate(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("数据库表初始化失败: %w", err)
	}
	if err := s.ensureDefaultSiteSettings(ctx, cfg); err != nil {
		pool.Close()
		return nil, fmt.Errorf("初始化站点 SEO/变现配置失败: %w", err)
	}
	if err := s.ensureDefaultTrendSettings(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("初始化 Google 趋势配置失败: %w", err)
	}
	if err := s.seedDefaults(ctx, cfg); err != nil {
		pool.Close()
		return nil, fmt.Errorf("初始化种子数据失败: %w", err)
	}
	return s, nil
}

func (s *Store) Close() {
	if s.Pool != nil {
		s.Pool.Close()
	}
}

func (s *Store) resolveSandboxURL(sourceType, playURL string) string {
	trimmed := strings.TrimSpace(playURL)
	if sourceType == "hosted" && strings.HasPrefix(trimmed, "/hosted-games/") {
		return s.SandboxPublicURL + trimmed
	}
	return trimmed
}

func (s *Store) migrate(ctx context.Context) error {
	schema := `
	CREATE TABLE IF NOT EXISTS admins (
		id BIGSERIAL PRIMARY KEY,
		username TEXT NOT NULL UNIQUE,
		password_hash TEXT NOT NULL,
		created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);

	CREATE TABLE IF NOT EXISTS categories (
		id BIGSERIAL PRIMARY KEY,
		name TEXT NOT NULL UNIQUE,
		slug TEXT NOT NULL UNIQUE,
		description TEXT NOT NULL DEFAULT '',
		accent_color TEXT NOT NULL DEFAULT '#1E5EFF',
		sort_order INT NOT NULL DEFAULT 0,
		created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);

	CREATE TABLE IF NOT EXISTS games (
		id BIGSERIAL PRIMARY KEY,
		title TEXT NOT NULL,
		slug TEXT NOT NULL UNIQUE,
		tagline TEXT NOT NULL DEFAULT '',
		description TEXT NOT NULL DEFAULT '',
		controls_hint TEXT NOT NULL DEFAULT '',
		developer TEXT NOT NULL DEFAULT 'PlayDock Studio',
		version TEXT NOT NULL DEFAULT '1.0.0',
		category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
		tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
		cover_url TEXT NOT NULL,
		source_type TEXT NOT NULL DEFAULT 'hosted',
		play_url TEXT NOT NULL,
		bundle_dir TEXT,
		aspect_ratio TEXT NOT NULL DEFAULT '16:9',
		input_modes TEXT[] NOT NULL DEFAULT ARRAY['keyboard','mouse']::TEXT[],
		mobile_friendly BOOLEAN NOT NULL DEFAULT FALSE,
		orientation TEXT NOT NULL DEFAULT 'landscape',
		status TEXT NOT NULL DEFAULT 'draft',
		featured BOOLEAN NOT NULL DEFAULT FALSE,
		sort_order INT NOT NULL DEFAULT 50,
		play_count BIGINT NOT NULL DEFAULT 0,
		rating_sum BIGINT NOT NULL DEFAULT 0,
		rating_count BIGINT NOT NULL DEFAULT 0,
		health_status TEXT NOT NULL DEFAULT 'unchecked',
		health_detail TEXT NOT NULL DEFAULT '',
		last_checked_at TIMESTAMPTZ,
		published_at TIMESTAMPTZ,
		created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
		updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);

	CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
	CREATE INDEX IF NOT EXISTS idx_games_category ON games(category_id);
	CREATE INDEX IF NOT EXISTS idx_games_featured ON games(featured);
	CREATE INDEX IF NOT EXISTS idx_games_mobile ON games(mobile_friendly);
	CREATE INDEX IF NOT EXISTS idx_games_health ON games(health_status);

	CREATE TABLE IF NOT EXISTS game_reports (
		id BIGSERIAL PRIMARY KEY,
		game_id BIGINT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
		reason TEXT NOT NULL,
		detail TEXT NOT NULL DEFAULT '',
		reporter_ua TEXT NOT NULL DEFAULT '',
		status TEXT NOT NULL DEFAULT 'open',
		admin_note TEXT NOT NULL DEFAULT '',
		created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
		resolved_at TIMESTAMPTZ
	);

	CREATE INDEX IF NOT EXISTS idx_reports_game ON game_reports(game_id);
	CREATE INDEX IF NOT EXISTS idx_reports_status ON game_reports(status);

	CREATE TABLE IF NOT EXISTS audit_logs (
		id BIGSERIAL PRIMARY KEY,
		actor TEXT NOT NULL,
		action TEXT NOT NULL,
		target_type TEXT NOT NULL,
		target_name TEXT NOT NULL,
		detail TEXT NOT NULL DEFAULT '',
		created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);

	ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_en TEXT NOT NULL DEFAULT '';
	ALTER TABLE categories ADD COLUMN IF NOT EXISTS description_en TEXT NOT NULL DEFAULT '';

	ALTER TABLE games ADD COLUMN IF NOT EXISTS title_en TEXT NOT NULL DEFAULT '';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS tagline_en TEXT NOT NULL DEFAULT '';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS description_en TEXT NOT NULL DEFAULT '';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS controls_hint_en TEXT NOT NULL DEFAULT '';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS tags_en TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
	ALTER TABLE games ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'local';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS external_id TEXT NOT NULL DEFAULT '';
	CREATE UNIQUE INDEX IF NOT EXISTS idx_games_provider_extid ON games(provider, external_id) WHERE external_id <> '';

	CREATE TABLE IF NOT EXISTS site_settings (
		id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
		payload JSONB NOT NULL DEFAULT '{}'::jsonb,
		admin_path TEXT NOT NULL DEFAULT '',
		updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);
	ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS admin_path TEXT NOT NULL DEFAULT '';

	ALTER TABLE games ADD COLUMN IF NOT EXISTS trend_keywords TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
	ALTER TABLE games ADD COLUMN IF NOT EXISTS external_trend_score DOUBLE PRECISION NOT NULL DEFAULT 0;
	ALTER TABLE games ADD COLUMN IF NOT EXISTS trend_reason TEXT NOT NULL DEFAULT '';
	ALTER TABLE games ADD COLUMN IF NOT EXISTS trend_pinned BOOLEAN NOT NULL DEFAULT FALSE;
	ALTER TABLE games ADD COLUMN IF NOT EXISTS banner_rank INT NOT NULL DEFAULT 0;
	ALTER TABLE games ADD COLUMN IF NOT EXISTS banner_last_shown_at TIMESTAMPTZ;
	ALTER TABLE games ADD COLUMN IF NOT EXISTS banner_streak_days INT NOT NULL DEFAULT 0;
	CREATE INDEX IF NOT EXISTS idx_games_banner_rank ON games(banner_rank) WHERE banner_rank > 0;

	CREATE TABLE IF NOT EXISTS trend_settings (
		id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
		payload JSONB NOT NULL DEFAULT '{}'::jsonb,
		updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);

	CREATE TABLE IF NOT EXISTS trend_runs (
		id BIGSERIAL PRIMARY KEY,
		trigger_type TEXT NOT NULL DEFAULT 'scheduled',
		actor TEXT NOT NULL DEFAULT 'system',
		status TEXT NOT NULL DEFAULT 'ok',
		providers_used TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
		signal_count INT NOT NULL DEFAULT 0,
		banner_updated INT NOT NULL DEFAULT 0,
		discovered_count INT NOT NULL DEFAULT 0,
		summary TEXT NOT NULL DEFAULT '',
		details JSONB NOT NULL DEFAULT '{}'::jsonb,
		started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
		finished_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
	);
	CREATE INDEX IF NOT EXISTS idx_trend_runs_started ON trend_runs(started_at DESC);
	`
	_, err := s.Pool.Exec(ctx, schema)
	return err
}

func (s *Store) enrichBuiltinGameDescriptions(ctx context.Context) error {
	enriched := []struct {
		slug, descZh, descEn, ctrlZh, ctrlEn string
	}{
		{
			"neon-breaker",
			"《星际霓虹弹球》将经典街机打砖块重塑为高帧率霓虹光效体验。玩家操控高能磁力反射板击碎多层装甲砖块，接住高速反弹的能量球并持续叠加高达 8 倍的连击倍率。随着关卡推进，砖块阵列会加入护盾核心与高速折射路线，考验微操预判与反弹角度控制。全作运行于 PlayDock 独立跨源安全沙箱，免下载即开即玩，全面适配桌面键鼠与移动端触屏拖拽。",
			"Neon Breaker reimagines the classic arcade brick-breaker with crisp 60fps particle physics and reactive neon feedback. Steer your energy paddle to shatter multi-layer armored blocks, control steep edge rebounds, and chain consecutive hits up to an 8x combo multiplier without dropping the plasma ball. Designed for both precision desktop play and smooth touch dragging inside PlayDock's isolated HTML5 sandbox.",
			"桌面端使用鼠标横向移动或键盘 A/D / 左右方向键控制挡板，空格键发球或暂停；手机端直接按住屏幕左右滑动追踪落点，建议通过挡板边缘微调反弹夹角。",
			"Move your mouse, drag on touchscreen, or press A/D or Left/Right Arrow keys to steer the paddle. Press Space to launch the ball or restart, and use paddle edges to angle steep shots.",
		},
		{
			"orbit-defender",
			"《星海陨石防线》是一款快节奏 HTML5 太空弧线射击街机游戏。小行星带正高速逼近轨道补给站，你需要驾驶双联离子拦截机在密集弹道间灵活机动，自动锁定并粉碎分裂陨石群。每清完一波都会提升敌群密度与陨石下落速度，合理利用三格护盾缓冲并在战线外围扫清大体积岩核，才能刷新最高生存波次纪录。",
			"Orbit Defender puts you at the helm of a twin-ion orbital interceptor guarding deep-space relay stations against relentless asteroid storms. Weave through fracturing rock waves with responsive lateral thrusters while your dual blasters auto-fire at incoming targets. Each cleared wave ramps up speed and density—protect your three shield bars and clear high-mass cores early to climb the wave leaderboard.",
			"使用 WASD / 方向键 或 鼠标 / 触屏拖拽灵活移动战机位置，双联离子炮默认开启自动连射；优先击破靠前大型陨石以防碎片封锁走位。",
			"Steer your interceptor with WASD, Arrow keys, mouse cursor, or touch drag while dual ion cannons auto-fire continuously. Prioritize large incoming asteroids early to keep evasion lanes clear.",
		},
		{
			"pulse-2048",
			"《数字合体 2048》采用高对比战术碳黑视觉与清脆手感调校，将经典 4×4 滑动合并规则带入零延迟网页端。每次滑动都会在棋盘空白处生成新数字，玩家需要将相同数值方块顺滑合并并一路推演合成 2048 甚至 4096。内置单步撤回容错与本地历史最高分记录，支持键盘方向键、WASD 与手机全向触屏手势。",
			"Pulse 2048 pairs the timeless 4x4 number-merging puzzle with zero-latency tactile feedback, crisp high-contrast tiles, one-step undo recovery, and persistent local high-score tracking. Slide matching tiles together to build powers of two toward 2048 and beyond while keeping your highest corner tile anchored. Built for quick keyboard bursts or smooth mobile swipe sessions.",
			"桌面端使用方向键或 WASD 向四个方向推动全部数字方块，支持 R 键快速重开与单步撤回；手机或平板端直接在棋盘区域上下左右滑动即可。",
			"Use Arrow keys, WASD, or swipe in any direction on mouse or touchscreen to merge matching numbered tiles. Keep your highest value anchored in one corner and press R anytime for a fresh board.",
		},
		{
			"hyper-snake",
			"《像素贪吃蛇·超频版》以稳定 60fps 帧率重现街机贪吃蛇的纯粹乐趣，并新增「标准 / 超频」双速度档位与「边界穿墙」战术开关。在霓虹像素网格中精准规划转向路径，吞噬金色高能光球可获得双倍积分并触发加速成长，同时避免撞击自身不断延长的尾迹。适合键盘极速微操与午休短局挑战。",
			"Hyper Snake delivers ultra-responsive 60fps retro arcade action with selectable Standard and Turbo speed tiers plus an optional wall-wrap toggle. Plot tight turns across the neon grid, collect golden energy orbs for bonus score multipliers, and manage your growing tail footprint without self-collision. Engineered for crisp keyboard input and repeatable high-score runs.",
			"使用键盘方向键或 WASD 精确控制蛇头四向转弯，空格键开始或立即重开；开局前可切换超频速度与穿墙模式以匹配不同难度偏好。",
			"Steer using Arrow keys or WASD, and press Space to start or instantly reset a run. Toggle Turbo speed and wall-wrap mode before launch to customize your risk-reward scoring strategy.",
		},
		{
			"reflex-grid",
			"《极速反应堆》是一款专为测试与训练视觉手速打造的 30 秒战术点击挑战。在 4×4 高亮矩阵中，蓝色目标核心与金色双倍能量核会随机瞬时闪现，你需要以最快速度完成精准点击并保持连击不断（最高可叠至 5 倍得分），同时绝对避开红色 X 干扰陷阱。对局结束将实时统计你的平均反应毫秒数与命中准确率。",
			"Reflex Grid is a focused 30-second tactical target trainer that measures your live average reaction time in milliseconds. Lock onto flashing blue targets and high-value golden 2x bonus cores across a 4x4 matrix while avoiding red X trap cells. Consecutive clean hits boost your combo multiplier up to 5x, making every millisecond and click angle count on desktop or touch.",
			"鼠标左键快速点按或手机触屏直接点击亮起的蓝色目标与金色双倍核心；遇到红色 X 陷阱格必须跳过以免断连扣分。",
			"Click with mouse or tap directly on touchscreen whenever blue target cells or golden 2x bonus cores light up. Avoid red X trap cells to preserve your combo multiplier up to 5x.",
		},
		{
			"memory-matrix",
			"《深空记忆矩阵》是一款循序渐进的视觉空间短期记忆训练游戏。每个关卡开始时，星格矩阵会短暂点亮一组能量坐标并在 1.5 秒后熄灭，玩家需要依靠空间轮廓记忆准确还原所有亮起位置。关卡网格将从入门的 3×3 逐步扩展至高难度的 6×6，既适合日常专注力热身，也能在桌面和手机触屏上随时挑战。",
			"Memory Matrix challenges your short-term visual-spatial recall with progressively larger starfield grids. Each stage illuminates a constellation pattern for 1.5 seconds before fading dark; reconstruct every highlighted cell from memory to advance from approachable 3x3 rounds up to demanding 6x6 matrices. Works effortlessly with mouse clicks or touch taps.",
			"开局先集中注意力记住 1.5 秒内亮起的所有星格坐标轮廓，灯光熄灭后使用鼠标或触屏依次点按还原正确位置即可进入下一阶矩阵。",
			"Study the illuminated star coordinates during the 1.5-second preview window, then click or tap every remembered cell after the lights fade to clear each stage.",
		},
	}

	for _, g := range enriched {
		_, _ = s.Pool.Exec(ctx,
			`UPDATE games SET description = $1 WHERE slug = $2 AND length(description) < 140`,
			g.descZh, g.slug,
		)
		_, _ = s.Pool.Exec(ctx,
			`UPDATE games SET description_en = $1 WHERE slug = $2 AND length(description_en) < 220`,
			g.descEn, g.slug,
		)
		_, _ = s.Pool.Exec(ctx,
			`UPDATE games SET controls_hint = $1 WHERE slug = $2 AND length(controls_hint) < 60`,
			g.ctrlZh, g.slug,
		)
		_, _ = s.Pool.Exec(ctx,
			`UPDATE games SET controls_hint_en = $1 WHERE slug = $2 AND length(controls_hint_en) < 100`,
			g.ctrlEn, g.slug,
		)
	}
	return nil
}

func (s *Store) backfillEnglishTranslations(ctx context.Context) error {
	catEn := []struct {
		slug, nameEn, descEn string
	}{
		{"arcade-action", "Arcade Action", "Fast-paced classic arcade gameplay with combos and instant action."},
		{"space-shooter", "Space Shooter", "Defend orbital stations against waves of asteroids and plasma storms."},
		{"puzzle-strategy", "Puzzle & Strategy", "Sharp number logic and planning puzzles that reward clever moves."},
		{"reflex-speed", "Reflex & Speed", "30-second high-precision reaction and accuracy challenges."},
		{"brain-memory", "Brain & Memory", "Visual-spatial memory sequences with escalating grid sizes."},
	}
	for _, c := range catEn {
		_, _ = s.Pool.Exec(ctx,
			`UPDATE categories SET name_en = $1, description_en = $2 WHERE slug = $3 AND name_en = ''`,
			c.nameEn, c.descEn, c.slug,
		)
	}

	gameEn := []struct {
		slug, titleEn, taglineEn, descEn, controlsEn string
		tagsEn                                       []string
	}{
		{
			"neon-breaker",
			"Neon Breaker",
			"Classic brick-breaker recharged with combo multipliers and particle bursts.",
			"Pilot an energy paddle to shatter multi-layer armored bricks, catch high-speed rebounds, and stack up to an 8x combo multiplier. Built for mouse, touch drag, and keyboard play.",
			"Move mouse, drag on touch, or press A/D / Arrow keys to steer paddle; Space to start.",
			[]string{"Brick Breaker", "Arcade", "High Score", "Singleplayer"},
		},
		{
			"orbit-defender",
			"Orbit Defender",
			"Pilot a twin-ion interceptor and hold the line against incoming meteor waves.",
			"An asteroid belt is closing in on the orbital relay! Weave through fractured rock waves with dual ion blasters, preserve three shield bars, and push for your highest wave.",
			"Use WASD / Arrow keys or mouse/touch drag to steer; auto-fire enabled by default.",
			[]string{"Shooter", "Space", "Endless Waves", "Arcade"},
		},
		{
			"pulse-2048",
			"Pulse 2048",
			"Crisp, tactile 2048 puzzle with one-step undo and persistent best score.",
			"Slide and merge matching numbered tiles on a high-contrast 4x4 grid to reach 2048 and beyond. Responsive keyboard controls and touch swipe gestures make it ideal for quick breaks.",
			"Arrow keys, WASD, or swipe on touch/mouse to slide tiles; press R to restart.",
			[]string{"2048", "Puzzle", "Numbers", "Casual"},
		},
		{
			"hyper-snake",
			"Hyper Snake",
			"Silky 60fps retro snake with Turbo speed tier and wall-wrap toggle.",
			"Pure pixel-grid snake action refined with Standard/Turbo speed modes and optional border wrap-around. Grab golden energy orbs for bonus points and avoid colliding with your own tail.",
			"Arrow keys or WASD to steer; Space to start or restart.",
			[]string{"Snake", "Retro", "Classic", "Arcade"},
		},
		{
			"reflex-grid",
			"Reflex Grid",
			"30-second tactical target challenge tracking average reaction time in ms.",
			"Lock onto glowing blue targets and golden 2x bonus cores across a 4x4 grid while avoiding red trap cells. Chain clean hits to multiply your score up to 5x.",
			"Click or tap glowing blue and golden cells; avoid red X traps.",
			[]string{"Reaction", "Speed Test", "Clicker", "Timed"},
		},
		{
			"memory-matrix",
			"Memory Matrix",
			"Memorize brief constellation patterns and reconstruct the grid under pressure.",
			"Each stage illuminates a cluster of star tiles for a fleeting moment before fading dark. Recall every lit cell to advance from 3x3 up to 6x6 matrices.",
			"Watch the highlighted tiles for 1.5s, then click or tap all lit coordinates.",
			[]string{"Memory", "Brain", "Focus", "Levels"},
		},
		{
			"photon-drift-beta",
			"Photon Drift (Beta Draft)",
			"Internal QA draft ready for admin preview and one-click publishing.",
			"Sample draft entry in the admin dashboard demonstrating draft preview, health checking, and batch publishing workflows.",
			"Arrow keys to steer, Space to boost.",
			[]string{"Beta", "Draft", "Space"},
		},
		{
			"block-logic-lab",
			"Block Logic Lab (Draft)",
			"Newly submitted puzzle bundle awaiting editorial review and cover polish.",
			"Sample draft entry demonstrating bundle replacement, device compatibility settings, and publishing.",
			"Arrow keys or touch swipe.",
			[]string{"Puzzle", "Review"},
		},
	}
	for _, g := range gameEn {
		_, _ = s.Pool.Exec(ctx,
			`UPDATE games SET title_en = $1, tagline_en = $2, description_en = $3, controls_hint_en = $4, tags_en = $5
			 WHERE slug = $6 AND title_en = ''`,
			g.titleEn, g.taglineEn, g.descEn, g.controlsEn, g.tagsEn, g.slug,
		)
	}
	// Upgrade built-in covers to HD generated key art where available
	_, _ = s.Pool.Exec(ctx, `UPDATE games SET cover_url = '/covers/neon-breaker.jpg' WHERE slug = 'neon-breaker' AND cover_url = '/covers/neon-breaker.svg'`)
	_, _ = s.Pool.Exec(ctx, `UPDATE games SET cover_url = '/covers/orbit-defender.jpg' WHERE slug = 'orbit-defender' AND cover_url = '/covers/orbit-defender.svg'`)

	_ = s.enrichBuiltinGameDescriptions(ctx)

	// Initial seed from GameDistribution if fewer than 12 GD games synced yet
	var gdCount int
	if err := s.Pool.QueryRow(ctx, `SELECT COUNT(*)::INT FROM games WHERE provider = 'gamedistribution'`).Scan(&gdCount); err == nil && gdCount < 12 {
		gdCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
		items, fetchErr := gamedist.NewClient().FetchCatalog(gdCtx, gamedist.FetchParams{
			Collection: "all",
			Category:   "All",
			Mobile:     "all",
			Amount:     24,
			Page:       1,
		})
		cancel()
		if fetchErr == nil && len(items) > 0 {
			res, syncErr := s.UpsertGameDistributionItems(ctx, items, true, 3, "system")
			if syncErr == nil {
				log.Printf("[gamedist] initial sync imported %d (updated %d) HTML5/WebGL games from GameDistribution", res.Imported, res.Updated)
			}
		} else if fetchErr != nil {
			log.Printf("[gamedist] initial sync skipped (can sync anytime in Admin): %v", fetchErr)
		}
	}
	return nil
}

func (s *Store) seedDefaults(ctx context.Context, cfg config.Config) error {
	// Ensure default admin exists
	var adminCount int
	if err := s.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM admins WHERE username = $1`, cfg.AdminUsername).Scan(&adminCount); err != nil {
		return err
	}
	if adminCount == 0 {
		hash, err := auth.HashPassword(cfg.AdminPassword)
		if err != nil {
			return err
		}
		if _, err := s.Pool.Exec(ctx,
			`INSERT INTO admins (username, password_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING`,
			cfg.AdminUsername, hash,
		); err != nil {
			return err
		}
	}

	var catCount int
	if err := s.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM categories`).Scan(&catCount); err != nil {
		return err
	}
	if catCount > 0 {
		return s.backfillEnglishTranslations(ctx)
	}

	seedCategories := []struct {
		name, slug, desc, accent string
		order                    int
	}{
		{"动作街机", "arcade-action", "快节奏经典街机玩法，上手即爽、连击停不下来", "#FF4D2E", 10},
		{"太空射击", "space-shooter", "穿越星域防线、躲避弹幕并迎击陨石群", "#1E5EFF", 20},
		{"策略益智", "puzzle-strategy", "数字推演与逻辑规划，越玩越上头", "#0E8A50", 30},
		{"敏捷挑战", "reflex-speed", "30 秒极限手速与精准度测试", "#D97706", 40},
		{"脑力训练", "brain-memory", "空间记忆与专注力阶梯闯关", "#7C3AED", 50},
	}

	catIDs := make(map[string]int64, len(seedCategories))
	for _, c := range seedCategories {
		var id int64
		if err := s.Pool.QueryRow(ctx,
			`INSERT INTO categories (name, slug, description, accent_color, sort_order)
			 VALUES ($1, $2, $3, $4, $5) RETURNING id`,
			c.name, c.slug, c.desc, c.accent, c.order,
		).Scan(&id); err != nil {
			return err
		}
		catIDs[c.slug] = id
	}

	now := time.Now().UTC()
	seedGames := []struct {
		title, slug, tagline, desc, controls, dev, ver, catSlug string
		tags, inputModes                                        []string
		cover, sourceType, playURL, ratio, orientation, status  string
		mobile, featured                                        bool
		sortOrder                                               int
		playCount, ratingSum, ratingCount                       int64
		healthStatus, healthDetail                              string
	}{
		{
			"星际霓虹弹球", "neon-breaker",
			"经典打砖块全面进化，连击倍率与粒子爆裂一气呵成",
			"控制高能反射板击碎多层装甲砖块，接住高速反弹的能量球并保持连击不断。支持鼠标滑控、触屏拖拽与键盘方向键三端操控，随时开一局解压。",
			"鼠标移动 / 触屏拖拽 或 键盘 A/D / 方向键控制挡板，空格键开始",
			"PlayDock 原创实验室", "1.2.0", "arcade-action",
			[]string{"打砖块", "街机", "高分连击", "单人"}, []string{"mouse", "keyboard", "touch"},
			"/covers/neon-breaker.svg", "hosted", "/hosted-games/neon-breaker/index.html", "16:9", "landscape", "published",
			true, true, 100, 482, 234, 49, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"星海陨石防线", "orbit-defender",
			"驾驶脉冲战机守护空间站，在陨石风暴中打出精准弹道",
			"小行星带正在逼近轨道补给站！灵活操控战机横向机动，开启双联离子炮击碎来袭陨石，每清完一波都会加快节奏。守住三格护盾，挑战个人最高波次纪录。",
			"WASD / 方向键 或 鼠标/触屏滑动控制战机，默认开启自动连射",
			"Orbit Nine Studio", "1.1.4", "space-shooter",
			[]string{"射击", "太空", "弹幕", "无尽波次"}, []string{"keyboard", "mouse", "touch"},
			"/covers/orbit-defender.svg", "hosted", "/hosted-games/orbit-defender/index.html", "16:9", "landscape", "published",
			true, true, 95, 391, 185, 39, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"数字合体 2048", "pulse-2048",
			"极简手感调校的 2048，支持撤回一步与本地历史最高分",
			"滑动合并相同数字方块，一路推演合成 2048 乃至 4096。采用清脆的节奏反馈与高对比配色，原生适配键盘方向键、WASD 与手机触控手势。",
			"方向键 / WASD 或鼠标/触屏上下左右滑动，R 键重开",
			"GridCraft", "2.0.1", "puzzle-strategy",
			[]string{"2048", "益智", "数字合并", "休闲"}, []string{"keyboard", "touch", "mouse"},
			"/covers/pulse-2048.svg", "hosted", "/hosted-games/pulse-2048/index.html", "4:3", "any", "published",
			true, true, 90, 615, 312, 64, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"像素贪吃蛇·超频版", "hyper-snake",
			"流畅 60fps 贪吃蛇，支持穿墙模式与速度档位切换",
			"保留最纯粹的像素贪吃蛇乐趣，加入标准/超频两档速度与边界穿墙开关。吃掉金色能量果可获得额外加分，专为键鼠极速转向手感优化。",
			"方向键 / WASD 控制蛇身转向，空格键开始或重开",
			"RetroPulse", "1.4.0", "arcade-action",
			[]string{"贪吃蛇", "像素", "经典", "街机"}, []string{"keyboard"},
			"/covers/hyper-snake.svg", "hosted", "/hosted-games/hyper-snake/index.html", "16:9", "landscape", "published",
			false, true, 85, 528, 248, 53, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"极速反应堆", "reflex-grid",
			"30 秒高密度靶点挑战，精准命中叠加最高 5 倍连击",
			"在 4x4 战术反应矩阵中，迅速锁定并点击亮起的蓝色目标核心与金色双倍核心，避开红色干扰陷阱。实时计算你的平均反应毫秒数。",
			"鼠标点击或手机触屏点按亮起的蓝色与金色方格",
			"Kinetix Lab", "1.0.3", "reflex-speed",
			[]string{"反应力", "手速", "点击挑战", "计时"}, []string{"mouse", "touch"},
			"/covers/reflex-grid.svg", "hosted", "/hosted-games/reflex-grid/index.html", "1:1", "any", "published",
			true, false, 80, 274, 121, 26, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"深空记忆矩阵", "memory-matrix",
			"瞬时点亮坐标图谱，挑战你的视觉空间短期记忆极限",
			"每一关都会短暂闪烁一组亮起的星格位置，灯光熄灭后按记忆还原所有正确格子。网格从 3x3 逐步扩展至 6x6，手机端与桌面端均可轻松上手。",
			"观察高亮星格 1.5 秒，熄灭后点击或触按还原全部位置",
			"MindDock", "1.1.0", "brain-memory",
			[]string{"记忆力", "脑力", "专注", "闯关"}, []string{"mouse", "touch"},
			"/covers/memory-matrix.svg", "hosted", "/hosted-games/memory-matrix/index.html", "4:3", "any", "published",
			true, false, 75, 219, 102, 22, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"光速轨道滑行（待上架测试版）", "photon-drift-beta",
			"内部联调版本 — 可在管理后台试玩审核后一键发布上架",
			"预置在管理后台草稿箱中的示例游戏，用于演示「草稿 → 试玩审核 → 批量上架」与「外链巡检」完整运营流程。",
			"方向键控制移动，空格键加速",
			"PlayDock QA 团队", "0.9.0-beta", "space-shooter",
			[]string{"测试版", "待上架", "太空"}, []string{"keyboard"},
			"/covers/orbit-defender.svg", "hosted", "/hosted-games/orbit-defender/index.html", "16:9", "landscape", "draft",
			false, false, 50, 6, 0, 0, "ok", "预置托管游戏文件正常（独立沙箱源可访问）",
		},
		{
			"方块逻辑实验室（待审草稿）", "block-logic-lab",
			"新提交的益智关卡包，等待编辑补充封面与审核上架",
			"示范草稿条目：编辑可以在管理后台替换其 ZIP 游戏包、上传新封面图、修改操控适配标签，然后批量发布上架。",
			"方向键或触控滑动操作",
			"Indie Collective", "0.8.2", "puzzle-strategy",
			[]string{"益智", "待审核"}, []string{"keyboard", "touch"},
			"/covers/pulse-2048.svg", "hosted", "/hosted-games/pulse-2048/index.html", "4:3", "any", "draft",
			true, false, 40, 2, 0, 0, "unchecked", "",
		},
	}

	var betaGameID int64
	for _, g := range seedGames {
		var pubAt *time.Time
		if g.status == "published" {
			t := now
			pubAt = &t
		}
		var checkedAt *time.Time
		if g.healthStatus != "unchecked" {
			t := now
			checkedAt = &t
		}
		var id int64
		if err := s.Pool.QueryRow(ctx, `
			INSERT INTO games (
				title, slug, tagline, description, controls_hint, developer, version,
				category_id, tags, cover_url, source_type, play_url, bundle_dir,
				aspect_ratio, input_modes, mobile_friendly, orientation,
				status, featured, sort_order, play_count, rating_sum, rating_count,
				health_status, health_detail, last_checked_at, published_at, created_at, updated_at
			) VALUES (
				$1, $2, $3, $4, $5, $6, $7,
				$8, $9, $10, $11, $12, NULL,
				$13, $14, $15, $16,
				$17, $18, $19, $20, $21, $22,
				$23, $24, $25, $26, $27, $27
			) RETURNING id`,
			g.title, g.slug, g.tagline, g.desc, g.controls, g.dev, g.ver,
			catIDs[g.catSlug], g.tags, g.cover, g.sourceType, g.playURL,
			g.ratio, g.inputModes, g.mobile, g.orientation,
			g.status, g.featured, g.sortOrder, g.playCount, g.ratingSum, g.ratingCount,
			g.healthStatus, g.healthDetail, checkedAt, pubAt, now,
		).Scan(&id); err != nil {
			return err
		}
		if g.slug == "photon-drift-beta" {
			betaGameID = id
		}
	}

	if betaGameID > 0 {
		_, _ = s.Pool.Exec(ctx, `
			INSERT INTO game_reports (game_id, reason, detail, reporter_ua, status)
			VALUES ($1, $2, $3, $4, 'open')`,
			betaGameID,
			"测试反馈：按键说明待补充",
			"示例异常反馈工单：可在管理后台「异常反馈工单」中一键处理、备注或跳转编辑修复。",
			"PlayDock QA Seed",
		)
	}

	_ = s.backfillEnglishTranslations(ctx)

	_ = s.AddAuditLog(ctx, cfg.AdminUsername, "系统初始化", "platform", "游舱 PlayDock 2.0",
		"已初始化 PostgreSQL 数据表、5 个分类、6 款精选可玩游戏、2 款待审草稿及独立沙箱源")
	return nil
}
