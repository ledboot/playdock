package server

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/models"
)

func (a *API) handleAdminGetTrendsOverview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	settings, err := a.store.GetTrendSettings(ctx)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取 Google 趋势配置失败")
		return
	}

	featured := true
	bannerRes, err := a.store.ListGames(ctx, models.GameListQuery{
		Status:   "published",
		Featured: &featured,
		Sort:     "banner",
		Page:     1,
		PageSize: 6,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取当前 Banner 推荐失败")
		return
	}

	drafts, err := a.store.ListTrendDraftCandidates(ctx, 24)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取趋势草稿队列失败")
		return
	}

	runs, err := a.store.ListRecentTrendRuns(ctx, 15)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取趋势同步历史失败")
		return
	}

	writeJSON(w, http.StatusOK, models.TrendOverview{
		Settings:        db.SanitizeTrendSettingsForAPI(settings),
		BannerGames:     bannerRes.Items,
		DraftCandidates: drafts,
		RecentRuns:      runs,
		IsRunning:       a.trendsEngine.IsRunning(),
		NextScheduledAt: a.trendsEngine.NextScheduledAt(ctx),
	})
}

func (a *API) handleAdminUpdateTrendSettings(w http.ResponseWriter, r *http.Request) {
	var input models.TrendSettings
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "趋势配置请求格式无效")
		return
	}

	updated, err := a.store.UpdateTrendSettings(r.Context(), input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, db.SanitizeTrendSettingsForAPI(updated))
}

func (a *API) handleAdminRunTrends(w http.ResponseWriter, r *http.Request) {
	runCtx, cancel := context.WithTimeout(r.Context(), 90*time.Second)
	defer cancel()

	run, err := a.trendsEngine.RunNow(runCtx, "manual", adminActor(r))
	if err != nil {
		status := http.StatusInternalServerError
		if strings.Contains(err.Error(), "正在执行中") {
			status = http.StatusConflict
		}
		writeError(w, status, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"run": run})
}

func (a *API) handleAdminPatchGameTrendPin(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	var body struct {
		Pinned bool `json:"pinned"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请求参数错误")
		return
	}
	updated, err := a.store.UpdateGameTrendPin(r.Context(), id, body.Pinned, adminActor(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "更新 Banner 锁位失败")
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"game": updated})
}
