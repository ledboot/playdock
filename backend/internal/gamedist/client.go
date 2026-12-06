package gamedist

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const DefaultFeedEndpoint = "https://catalog.api.gamedistribution.com/api/v2.0/rss/All/"

type FeedItem struct {
	Title        string   `json:"Title"`
	Md5          string   `json:"Md5"`
	Description  string   `json:"Description"`
	Instructions string   `json:"Instructions"`
	Type         string   `json:"Type"`
	SubType      string   `json:"SubType"`
	Mobile       string   `json:"Mobile"`
	Height       int      `json:"Height"`
	Width        int      `json:"Width"`
	Https        bool     `json:"Https"`
	Url          string   `json:"Url"`
	Asset        []string `json:"Asset"`
	Category     []string `json:"Category"`
	Tag          []string `json:"Tag"`
}

type FetchParams struct {
	Collection string // upstream rss/All expects "all"
	Category   string // All | Action | Adventure | Arcade | Puzzle | Racing | Shooting | Sports | Casual | Simulation | Cards ...
	SubType    string // all | WebGL | Javascript | Construct2 | Construct3 | Unity
	Tag        string
	Mobile     string // all | true | false (filtered client-side since upstream rss/All requires mobile=all)
	Amount     int    // 1..100
	Page       int    // 1..N
}

type PreviewItem struct {
	Md5             string   `json:"md5"`
	Title           string   `json:"title"`
	Description     string   `json:"description"`
	Instructions    string   `json:"instructions"`
	SubType         string   `json:"subType"`
	MobileFriendly  bool     `json:"mobileFriendly"`
	Width           int      `json:"width"`
	Height          int      `json:"height"`
	AspectRatio     string   `json:"aspectRatio"`
	Orientation     string   `json:"orientation"`
	CoverURL        string   `json:"coverUrl"`
	PlayURL         string   `json:"playUrl"`
	Categories      []string `json:"categories"`
	MappedCatSlug   string   `json:"mappedCategorySlug"`
	MappedCatNameZh string   `json:"mappedCategoryNameZh"`
	MappedCatNameEn string   `json:"mappedCategoryNameEn"`
	Tags            []string `json:"tags"`
	AlreadyImported bool     `json:"alreadyImported"`
}

type CategoryMapping struct {
	Slug   string
	NameZh string
	NameEn string
	DescZh string
	DescEn string
	Accent string
	Order  int
}

var categoryMap = map[string]CategoryMapping{
	"action":            {Slug: "arcade-action", NameZh: "动作街机", NameEn: "Action & Arcade", DescZh: "爽快战斗、闯关与快节奏街机体验", DescEn: "Fast-paced combat, platformers, and classic arcade thrills.", Accent: "#FF4D2E", Order: 10},
	"arcade":            {Slug: "arcade-action", NameZh: "动作街机", NameEn: "Action & Arcade", DescZh: "爽快战斗、闯关与快节奏街机体验", DescEn: "Fast-paced combat, platformers, and classic arcade thrills.", Accent: "#FF4D2E", Order: 10},
	"battle":            {Slug: "arcade-action", NameZh: "动作街机", NameEn: "Action & Arcade", DescZh: "爽快战斗、闯关与快节奏街机体验", DescEn: "Fast-paced combat, platformers, and classic arcade thrills.", Accent: "#FF4D2E", Order: 10},
	".io":               {Slug: "arcade-action", NameZh: "动作街机", NameEn: "Action & Arcade", DescZh: "爽快战斗、闯关与快节奏街机体验", DescEn: "Fast-paced combat, platformers, and classic arcade thrills.", Accent: "#FF4D2E", Order: 10},
	"fighting":          {Slug: "arcade-action", NameZh: "动作街机", NameEn: "Action & Arcade", DescZh: "爽快战斗、闯关与快节奏街机体验", DescEn: "Fast-paced combat, platformers, and classic arcade thrills.", Accent: "#FF4D2E", Order: 10},
	"shooting":          {Slug: "space-shooter", NameZh: "射击枪战", NameEn: "Shooting", DescZh: "精准瞄准、弹幕突围与火力压制", DescEn: "Precision aiming, bullet-hell survival, and tactical firefights.", Accent: "#3B82F6", Order: 20},
	"shooter":           {Slug: "space-shooter", NameZh: "射击枪战", NameEn: "Shooting", DescZh: "精准瞄准、弹幕突围与火力压制", DescEn: "Precision aiming, bullet-hell survival, and tactical firefights.", Accent: "#3B82F6", Order: 20},
	"puzzle":            {Slug: "puzzle-strategy", NameZh: "策略益智", NameEn: "Puzzle & Strategy", DescZh: "逻辑解谜、消除合体与策略布局", DescEn: "Clever logic puzzles, match-3, merge, and tactical strategy.", Accent: "#10B981", Order: 30},
	"merge":             {Slug: "puzzle-strategy", NameZh: "策略益智", NameEn: "Puzzle & Strategy", DescZh: "逻辑解谜、消除合体与策略布局", DescEn: "Clever logic puzzles, match-3, merge, and tactical strategy.", Accent: "#10B981", Order: 30},
	"strategy":          {Slug: "puzzle-strategy", NameZh: "策略益智", NameEn: "Puzzle & Strategy", DescZh: "逻辑解谜、消除合体与策略布局", DescEn: "Clever logic puzzles, match-3, merge, and tactical strategy.", Accent: "#10B981", Order: 30},
	"mahjong":           {Slug: "puzzle-strategy", NameZh: "策略益智", NameEn: "Puzzle & Strategy", DescZh: "逻辑解谜、消除合体与策略布局", DescEn: "Clever logic puzzles, match-3, merge, and tactical strategy.", Accent: "#10B981", Order: 30},
	"mahjong & connect": {Slug: "puzzle-strategy", NameZh: "策略益智", NameEn: "Puzzle & Strategy", DescZh: "逻辑解谜、消除合体与策略布局", DescEn: "Clever logic puzzles, match-3, merge, and tactical strategy.", Accent: "#10B981", Order: 30},
	"board":             {Slug: "cards-board", NameZh: "棋牌桌面", NameEn: "Cards & Board", DescZh: "纸牌接龙、桌游对弈与经典棋牌", DescEn: "Solitaire, tabletop classics, and card battlers.", Accent: "#8B5CF6", Order: 55},
	"educational":       {Slug: "brain-memory", NameZh: "脑力训练", NameEn: "Brain & Memory", DescZh: "空间记忆与专注力阶梯闯关", DescEn: "Spatial memory, attention drills, and step-by-step brain training.", Accent: "#7C3AED", Order: 50},
	"education":         {Slug: "brain-memory", NameZh: "脑力训练", NameEn: "Brain & Memory", DescZh: "空间记忆与专注力阶梯闯关", DescEn: "Spatial memory, attention drills, and step-by-step brain training.", Accent: "#7C3AED", Order: 50},
	"cards":             {Slug: "cards-board", NameZh: "棋牌桌面", NameEn: "Cards & Board", DescZh: "纸牌接龙、桌游对弈与经典棋牌", DescEn: "Solitaire, tabletop classics, and card battlers.", Accent: "#8B5CF6", Order: 55},
	"racing":            {Slug: "racing-driving", NameZh: "赛车竞速", NameEn: "Racing & Driving", DescZh: "极限漂移、摩托特技与赛道狂飙", DescEn: "High-speed drifting, stunt bikes, and circuit racing.", Accent: "#F59E0B", Order: 25},
	"racing & driving":  {Slug: "racing-driving", NameZh: "赛车竞速", NameEn: "Racing & Driving", DescZh: "极限漂移、摩托特技与赛道狂飙", DescEn: "High-speed drifting, stunt bikes, and circuit racing.", Accent: "#F59E0B", Order: 25},
	"driving":           {Slug: "racing-driving", NameZh: "赛车竞速", NameEn: "Racing & Driving", DescZh: "极限漂移、摩托特技与赛道狂飙", DescEn: "High-speed drifting, stunt bikes, and circuit racing.", Accent: "#F59E0B", Order: 25},
	"sports":            {Slug: "sports-arena", NameZh: "体育竞技", NameEn: "Sports", DescZh: "足球篮球、台球竞技与赛场对决", DescEn: "Soccer, basketball, billiards, and competitive sports.", Accent: "#06B6D4", Order: 35},
	"basketball":        {Slug: "sports-arena", NameZh: "体育竞技", NameEn: "Sports", DescZh: "足球篮球、台球竞技与赛场对决", DescEn: "Soccer, basketball, billiards, and competitive sports.", Accent: "#06B6D4", Order: 35},
	"soccer":            {Slug: "sports-arena", NameZh: "体育竞技", NameEn: "Sports", DescZh: "足球篮球、台球竞技与赛场对决", DescEn: "Soccer, basketball, billiards, and competitive sports.", Accent: "#06B6D4", Order: 35},
	"adventure":         {Slug: "adventure-rpg", NameZh: "冒险闯关", NameEn: "Adventure", DescZh: "奇幻探索、地牢寻宝与剧情闯关", DescEn: "World exploration, dungeon quests, and platform adventures.", Accent: "#EC4899", Order: 15},
	"casual":            {Slug: "casual-sim", NameZh: "休闲模拟", NameEn: "Casual & Sim", DescZh: "轻松解压、模拟经营与放置养成", DescEn: "Relaxing hypercasual hits, tycoon builders, and idle sims.", Accent: "#14B8A6", Order: 12},
	"hypercasual":       {Slug: "casual-sim", NameZh: "休闲模拟", NameEn: "Casual & Sim", DescZh: "轻松解压、模拟经营与放置养成", DescEn: "Relaxing hypercasual hits, tycoon builders, and idle sims.", Accent: "#14B8A6", Order: 12},
	"simulation":        {Slug: "casual-sim", NameZh: "休闲模拟", NameEn: "Casual & Sim", DescZh: "轻松解压、模拟经营与放置养成", DescEn: "Relaxing hypercasual hits, tycoon builders, and idle sims.", Accent: "#14B8A6", Order: 12},
	"clicker":           {Slug: "reflex-speed", NameZh: "敏捷挑战", NameEn: "Skill & Clicker", DescZh: "手速点击、反应挑战与节奏闯关", DescEn: "Fast-reflex skill tests, clickers, and timing challenges.", Accent: "#D97706", Order: 40},
	"agility":           {Slug: "reflex-speed", NameZh: "敏捷挑战", NameEn: "Skill & Clicker", DescZh: "手速点击、反应挑战与节奏闯关", DescEn: "Fast-reflex skill tests, clickers, and timing challenges.", Accent: "#D97706", Order: 40},
	"skill":             {Slug: "reflex-speed", NameZh: "敏捷挑战", NameEn: "Skill & Clicker", DescZh: "手速点击、反应挑战与节奏闯关", DescEn: "Fast-reflex skill tests, clickers, and timing challenges.", Accent: "#D97706", Order: 40},
}

func MapCategory(cats []string) CategoryMapping {
	for _, raw := range cats {
		key := strings.ToLower(strings.TrimSpace(raw))
		if m, ok := categoryMap[key]; ok {
			return m
		}
	}
	return categoryMap["casual"]
}

type Client struct {
	httpClient *http.Client
	endpoint   string
}

func NewClient() *Client {
	return &Client{
		httpClient: &http.Client{Timeout: 15 * time.Second},
		endpoint:   DefaultFeedEndpoint,
	}
}

func normalizeUpstreamCategory(cat string) string {
	switch strings.ToLower(strings.TrimSpace(cat)) {
	case "", "all":
		return "All"
	case "racing", "driving", "racing & driving":
		return "Racing & Driving"
	case "shooting", "shooter":
		return "Shooter"
	case "action", "battle":
		return "Battle"
	case "arcade", "agility", "skill":
		return "Agility"
	case "hypercasual":
		return "Casual"
	default:
		return strings.TrimSpace(cat)
	}
}

func (c *Client) FetchCatalog(ctx context.Context, p FetchParams) ([]PreviewItem, error) {
	category := normalizeUpstreamCategory(p.Category)
	subType := strings.TrimSpace(p.SubType)
	if subType == "" {
		subType = "all"
	}
	tag := strings.TrimSpace(p.Tag)
	if tag == "" {
		tag = "All"
	}
	mobileFilter := strings.ToLower(strings.TrimSpace(p.Mobile))
	if mobileFilter == "" {
		mobileFilter = "all"
	}
	amount := p.Amount
	if amount < 1 {
		amount = 24
	}
	if amount > 100 {
		amount = 100
	}
	page := p.Page
	if page < 1 {
		page = 1
	}

	// Upstream catalog.api.gamedistribution.com rss/All requires collection=all & mobile=all;
	// filter mobile compatibility locally from the returned items.
	upstreamAmount := amount
	if mobileFilter == "true" || mobileFilter == "false" {
		upstreamAmount = amount * 2
		if upstreamAmount < 48 {
			upstreamAmount = 48
		}
		if upstreamAmount > 100 {
			upstreamAmount = 100
		}
	}

	q := url.Values{}
	q.Set("collection", "all")
	q.Set("categories", category)
	q.Set("tags", tag)
	q.Set("subType", subType)
	q.Set("type", "html5")
	q.Set("mobile", "all")
	q.Set("rewarded", "all")
	q.Set("amount", fmt.Sprintf("%d", upstreamAmount))
	q.Set("page", fmt.Sprintf("%d", page))
	q.Set("format", "json")

	reqURL := c.endpoint + "?" + q.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "PlayDock-GDSync/2.1")
	req.Header.Set("Accept", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("连接 GameDistribution 接口失败: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GameDistribution 返回状态异常: HTTP %d", resp.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return nil, fmt.Errorf("读取响应失败: %w", err)
	}

	var rawItems []FeedItem
	if err := json.Unmarshal(body, &rawItems); err != nil {
		return nil, fmt.Errorf("解析 GameDistribution JSON 失败: %w", err)
	}

	out := make([]PreviewItem, 0, len(rawItems))
	for _, item := range rawItems {
		md5 := strings.TrimSpace(item.Md5)
		title := strings.TrimSpace(item.Title)
		if md5 == "" || title == "" {
			continue
		}
		playURL := strings.TrimSpace(item.Url)
		if playURL == "" {
			playURL = fmt.Sprintf("https://html5.gamedistribution.com/%s/", md5)
		}
		cover := pickBestAsset(item.Asset, md5)
		mobileOK := detectMobileFriendly(item)
		if mobileFilter == "true" && !mobileOK {
			continue
		}
		if mobileFilter == "false" && mobileOK {
			continue
		}
		orient := "landscape"
		ratio := "16:9"
		if item.Height > item.Width && item.Width > 0 {
			orient = "portrait"
			ratio = "auto"
		} else if item.Width > 0 && item.Height > 0 && item.Width == item.Height {
			orient = "any"
			ratio = "1:1"
		}

		mapped := MapCategory(item.Category)
		out = append(out, PreviewItem{
			Md5:             md5,
			Title:           title,
			Description:     strings.TrimSpace(item.Description),
			Instructions:    strings.TrimSpace(item.Instructions),
			SubType:         strings.TrimSpace(item.SubType),
			MobileFriendly:  mobileOK,
			Width:           item.Width,
			Height:          item.Height,
			AspectRatio:     ratio,
			Orientation:     orient,
			CoverURL:        cover,
			PlayURL:         playURL,
			Categories:      item.Category,
			MappedCatSlug:   mapped.Slug,
			MappedCatNameZh: mapped.NameZh,
			MappedCatNameEn: mapped.NameEn,
			Tags:            cleanTags(item.Tag),
		})
		if len(out) >= amount {
			break
		}
	}
	return out, nil
}

func detectMobileFriendly(item FeedItem) bool {
	if strings.EqualFold(item.Mobile, "true") || item.Mobile == "1" {
		return true
	}
	if item.Height > item.Width && item.Width > 0 {
		return true
	}
	combined := strings.ToLower(item.Instructions + " " + strings.Join(item.Tag, " "))
	for _, kw := range []string{"touch", "tap", "swipe", "mobile", "on-screen", "joystick"} {
		if strings.Contains(combined, kw) {
			return true
		}
	}
	hasKeyboardOnly := strings.Contains(combined, "wasd") || strings.Contains(combined, "arrow key")
	if !hasKeyboardOnly {
		for _, c := range item.Category {
			cl := strings.ToLower(strings.TrimSpace(c))
			if cl == "casual" || cl == "hypercasual" || cl == "cards" || cl == "puzzle" || cl == "mahjong" || cl == "board" {
				return true
			}
		}
	}
	return false
}

func pickBestAsset(assets []string, md5 string) string {
	// Prefer 1280x720 (16:9 HD) -> 512x384 -> 1280x550 -> 512x512 -> any
	priorities := []string{"1280x720", "512x384", "1280x550", "512x512"}
	for _, pref := range priorities {
		for _, a := range assets {
			if strings.Contains(a, pref) {
				return a
			}
		}
	}
	if len(assets) > 0 && strings.TrimSpace(assets[0]) != "" {
		return strings.TrimSpace(assets[0])
	}
	return fmt.Sprintf("https://img.gamedistribution.com/%s-512x384.jpg", md5)
}

func cleanTags(tags []string) []string {
	out := make([]string, 0, len(tags))
	seen := map[string]bool{}
	for _, t := range tags {
		v := strings.TrimSpace(t)
		if v == "" || strings.EqualFold(v, "No Blood") || strings.EqualFold(v, "Kids Friendly") {
			continue
		}
		low := strings.ToLower(v)
		if seen[low] {
			continue
		}
		seen[low] = true
		out = append(out, v)
		if len(out) >= 8 {
			break
		}
	}
	return out
}

func AllKnownMappings() []CategoryMapping {
	seen := map[string]bool{}
	var res []CategoryMapping
	for _, m := range categoryMap {
		if !seen[m.Slug] {
			seen[m.Slug] = true
			res = append(res, m)
		}
	}
	return res
}
