package server

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/models"
)

func (a *API) handlePublicSiteSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取站点配置失败")
		return
	}
	writeJSON(w, http.StatusOK, settings)
}

func (a *API) handlePublicAdsTxt(w http.ResponseWriter, r *http.Request) {
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("# PlayDock ads.txt temporarily unavailable\n"))
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=300")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(db.BuildAdsTxt(settings)))
}

func (a *API) handlePublicVerifyGoogle(w http.ResponseWriter, r *http.Request) {
	file := strings.TrimLeft(strings.TrimSpace(r.URL.Query().Get("file")), "/")
	if file == "" {
		http.NotFound(w, r)
		return
	}
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil || settings.GscHtmlFileName == "" || !strings.EqualFold(file, settings.GscHtmlFileName) {
		http.NotFound(w, r)
		return
	}
	content := strings.TrimSpace(settings.GscHtmlFileContent)
	if content == "" {
		content = "google-site-verification: " + settings.GscHtmlFileName
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(content))
}

func (a *API) handlePublicIndexNowKey(w http.ResponseWriter, r *http.Request) {
	key := strings.TrimSpace(r.URL.Query().Get("key"))
	if key == "" {
		http.NotFound(w, r)
		return
	}
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil || settings.IndexNowKey == "" || !strings.EqualFold(key, settings.IndexNowKey) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(settings.IndexNowKey))
}

func (a *API) handleAdminGetSiteSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取 SEO 与变现配置失败")
		return
	}
	writeJSON(w, http.StatusOK, settings)
}

func (a *API) handleAdminUpdateSiteSettings(w http.ResponseWriter, r *http.Request) {
	var input models.SiteSettings
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "配置请求体格式无效")
		return
	}
	updated, err := a.store.UpdateSiteSettings(r.Context(), input, a.cfg, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

// collectionLandingPaths are the curated SEO landing pages served by the
// frontend. The Christmas page lives at the root rather than under /collections
// so it can be used as a standalone marketing URL.
var collectionLandingPaths = []string{
	"/collections/free-browser-games",
	"/collections/games-without-download",
	"/collections/instant-play-games",
	"/collections/mobile-browser-games",
	"/collections/two-player-games",
	"/collections/io-games",
	"/collections/idle-clicker-games",
	"/collections/three-d-browser-games",
	"/collections/retro-arcade-games",
	"/christmas-games",
}

func (a *API) handleAdminIndexNowPing(w http.ResponseWriter, r *http.Request) {
	settings, err := a.store.GetSiteSettings(r.Context(), a.cfg)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取 IndexNow Key 失败")
		return
	}
	if settings.IndexNowKey == "" {
		writeError(w, http.StatusBadRequest, "IndexNow Key 尚未生成")
		return
	}

	siteURL := strings.TrimRight(a.cfg.SitePublicURL, "/")
	if siteURL == "" {
		siteURL = "https://playdock.top"
	}
	parsedSite, err := url.Parse(siteURL)
	if err != nil || parsedSite.Host == "" {
		writeError(w, http.StatusBadRequest, "站点公网 URL 配置无效")
		return
	}

	urlSet := map[string]bool{}
	urlList := make([]string, 0, 128)
	addURL := func(u string) {
		if !urlSet[u] {
			urlSet[u] = true
			urlList = append(urlList, u)
		}
	}

	addURL(siteURL + "/")
	addURL(siteURL + "/zh")
	addURL(siteURL + "/about")
	addURL(siteURL + "/privacy")
	addURL(siteURL + "/terms")
	addURL(siteURL + "/contact")

	// Curated collection landing pages. Mirrors frontend/src/lib/collections.ts;
	// keep the two lists in sync when adding a new landing page.
	for _, path := range collectionLandingPaths {
		addURL(siteURL + path)
	}

	if cats, catErr := a.store.ListCategories(r.Context()); catErr == nil {
		for _, c := range cats {
			if c.PublishedCount > 0 {
				addURL(fmt.Sprintf("%s/category/%s", siteURL, url.PathEscape(c.Slug)))
			}
		}
	}

	page := 1
	totalPages := 1
	for page <= totalPages && page <= 50 && len(urlList) < 1000 {
		list, listErr := a.store.ListGames(r.Context(), models.GameListQuery{
			Status:   "published",
			Sort:     "popular",
			Page:     page,
			PageSize: 100,
		})
		if listErr != nil || list == nil {
			break
		}
		totalPages = list.TotalPages
		for _, g := range list.Items {
			addURL(fmt.Sprintf("%s/games/%s", siteURL, url.PathEscape(g.Slug)))
		}
		page++
	}

	payload := map[string]any{
		"host":        parsedSite.Host,
		"key":         settings.IndexNowKey,
		"keyLocation": fmt.Sprintf("%s/%s.txt", siteURL, settings.IndexNowKey),
		"urlList":     urlList,
	}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "构造 IndexNow 请求失败")
		return
	}

	endpoint := "https://api.indexnow.org/indexnow"
	reqCtx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "创建 IndexNow HTTP 请求失败")
		return
	}
	req.Header.Set("Content-Type", "application/json; charset=utf-8")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		writeError(w, http.StatusBadGateway, fmt.Sprintf("请求 IndexNow 失败: %v", err))
		return
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))

	result := models.IndexNowPingResult{
		SubmittedCount: len(urlList),
		Endpoint:       endpoint,
		StatusCode:     resp.StatusCode,
	}

	if resp.StatusCode == http.StatusOK || resp.StatusCode == http.StatusAccepted {
		result.Message = fmt.Sprintf("已成功向 IndexNow 推送 %d 个 URL（HTTP %d）", len(urlList), resp.StatusCode)
	} else {
		snippet := strings.TrimSpace(string(respBody))
		if snippet == "" {
			snippet = resp.Status
		}
		result.Message = fmt.Sprintf("IndexNow 返回 HTTP %d: %s", resp.StatusCode, snippet)
		writeJSON(w, http.StatusBadGateway, result)
		return
	}

	_ = a.store.AddAuditLog(
		r.Context(),
		adminActor(r),
		"IndexNow 推送全站索引",
		"seo",
		parsedSite.Host,
		result.Message,
	)

	writeJSON(w, http.StatusOK, result)
}

func (a *API) handleInternalVerifyAdminSlug(w http.ResponseWriter, r *http.Request) {
	slug := strings.TrimSpace(r.URL.Query().Get("slug"))
	valid := a.store.VerifyAdminPath(r.Context(), slug)
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, map[string]bool{"valid": valid})
}

func (a *API) handleAdminGetSecuritySettings(w http.ResponseWriter, r *http.Request) {
	sec, err := a.store.GetAdminSecuritySettings(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取后台安全入口配置失败")
		return
	}
	writeJSON(w, http.StatusOK, sec)
}

func (a *API) handleAdminUpdateSecuritySettings(w http.ResponseWriter, r *http.Request) {
	var body struct {
		AdminPath string `json:"adminPath"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式无效")
		return
	}
	updated, err := a.store.UpdateAdminPath(r.Context(), body.AdminPath, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, updated)
}
