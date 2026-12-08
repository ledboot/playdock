package server

import (
	"net/http"
	"regexp"
	"strings"

	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/models"
)

var automatedBotUARegex = regexp.MustCompile(`(?i)HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|Cloudflare-AI-Search|Cloudflare-AgentReadiness|GoogleAdSense|Mediapartners-Google|AdsBot-Google|Googlebot|Bingbot|BingPreview|Yandex|Baiduspider|Bytespider|PetalBot|SemrushBot|AhrefsBot|MJ12bot|DotBot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|PerplexityBot|Applebot|facebookexternalhit|Twitterbot|Slackbot|Discordbot|WhatsApp|Lighthouse|Chrome-Lighthouse|PageSpeed|PTST|(^|[^a-z])bot($|[^a-z])|crawler|spider|curl/|wget/|python-requests|python-urllib|aiohttp|node-fetch|undici`)

// IsAutomatedBotUserAgent reports whether ua belongs to a crawler, headless runner, or CLI fetcher.
func IsAutomatedBotUserAgent(ua string) bool {
	trimmed := strings.TrimSpace(ua)
	if trimmed == "" || strings.EqualFold(trimmed, "Mozilla/5.0") || strings.EqualFold(trimmed, "node") {
		return true
	}
	return automatedBotUARegex.MatchString(trimmed)
}

func (a *API) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":        "ok",
		"service":       "playdock-go-api",
		"sandboxOrigin": a.cfg.SandboxPublicURL,
	})
}

func (a *API) handlePublicCategories(w http.ResponseWriter, r *http.Request) {
	items, err := a.store.ListCategories(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取分类失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (a *API) handleFeaturedGames(w http.ResponseWriter, r *http.Request) {
	featured := true
	res, err := a.store.ListGames(r.Context(), models.GameListQuery{
		Status:   "published",
		Featured: &featured,
		Sort:     "popular",
		Page:     1,
		PageSize: 6,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取精选游戏失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": res.Items})
}

func (a *API) handleGamesBySlugs(w http.ResponseWriter, r *http.Request) {
	raw := strings.TrimSpace(r.URL.Query().Get("slugs"))
	if raw == "" {
		writeJSON(w, http.StatusOK, map[string]any{"items": []models.Game{}})
		return
	}
	var slugs []string
	for _, s := range strings.Split(raw, ",") {
		if t := strings.TrimSpace(s); t != "" {
			slugs = append(slugs, t)
		}
		if len(slugs) >= 24 {
			break
		}
	}
	items, err := a.store.GetPublishedGamesBySlugs(r.Context(), slugs)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "查询游戏记录失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (a *API) handlePublicGames(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	mobileOnly := q.Get("mobileOnly") == "true" || q.Get("mobileOnly") == "1"
	res, err := a.store.ListGames(r.Context(), models.GameListQuery{
		Status:     "published",
		Category:   q.Get("category"),
		Tag:        q.Get("tag"),
		Q:          q.Get("q"),
		Provider:   q.Get("provider"),
		MobileOnly: mobileOnly,
		InputMode:  q.Get("inputMode"),
		Sort:       q.Get("sort"),
		Page:       queryInt(r, "page", 1),
		PageSize:   queryInt(r, "pageSize", 24),
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载游戏列表失败")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (a *API) handleGameDetail(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	game, err := a.store.GetGameBySlug(r.Context(), slug)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载游戏详情失败")
		return
	}
	if game == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}

	_, isAdmin := auth.GetAuthenticatedAdmin(r, a.cfg.SessionSecret)
	if game.Status != "published" && !isAdmin {
		writeError(w, http.StatusNotFound, "该游戏尚未上架或已下架")
		return
	}

	catSlug := ""
	if game.CategorySlug != nil {
		catSlug = *game.CategorySlug
	}
	relList, _ := a.store.ListGames(r.Context(), models.GameListQuery{
		Status:   "published",
		Category: catSlug,
		Sort:     "popular",
		Page:     1,
		PageSize: 6,
	})
	related := make([]models.Game, 0, 4)
	if relList != nil {
		for _, item := range relList.Items {
			if item.ID != game.ID {
				related = append(related, item)
			}
			if len(related) == 4 {
				break
			}
		}
	}
	if len(related) < 3 {
		fallback, _ := a.store.ListGames(r.Context(), models.GameListQuery{
			Status:   "published",
			Sort:     "popular",
			Page:     1,
			PageSize: 6,
		})
		if fallback != nil {
			seen := map[int64]bool{game.ID: true}
			for _, x := range related {
				seen[x.ID] = true
			}
			for _, item := range fallback.Items {
				if !seen[item.ID] {
					related = append(related, item)
					seen[item.ID] = true
				}
				if len(related) == 4 {
					break
				}
			}
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"game":    game,
		"related": related,
	})
}

func (a *API) handleRecordPlay(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if IsAutomatedBotUserAgent(r.UserAgent()) {
		game, err := a.store.GetGameBySlug(r.Context(), slug)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "记录游玩失败")
			return
		}
		if game == nil || game.Status != "published" {
			writeError(w, http.StatusNotFound, "游戏不存在或未上架")
			return
		}
		writeJSON(w, http.StatusOK, map[string]int64{"playCount": game.PlayCount})
		return
	}
	count, found, err := a.store.IncrementPlayCount(r.Context(), slug)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "记录游玩失败")
		return
	}
	if !found {
		writeError(w, http.StatusNotFound, "游戏不存在或未上架")
		return
	}
	writeJSON(w, http.StatusOK, map[string]int64{"playCount": count})
}

func (a *API) handleRateGame(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	var body struct {
		Score int `json:"score"`
	}
	if err := decodeJSON(r, &body); err != nil || body.Score < 1 || body.Score > 5 {
		writeError(w, http.StatusBadRequest, "评分必须是 1 到 5 之间的整数")
		return
	}
	avg, count, found, err := a.store.AddRating(r.Context(), slug, body.Score)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "提交评分失败")
		return
	}
	if !found {
		writeError(w, http.StatusNotFound, "游戏不存在或未上架")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"ratingAvg":   avg,
		"ratingCount": count,
	})
}

func (a *API) handleCreateReport(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	var input models.CreateReportInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "请填写有效的异常反馈信息")
		return
	}
	rep, err := a.store.CreateReport(r.Context(), slug, input, r.UserAgent())
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if rep == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"report": rep})
}
