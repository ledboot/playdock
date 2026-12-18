package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/config"
	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/healthcheck"
	"github.com/playdock/game-hub-backend/internal/trends"
)

type ctxKey string

const adminCtxKey ctxKey = "admin_username"

type API struct {
	cfg          config.Config
	store        *db.Store
	checker      *healthcheck.Checker
	gdClient     *gamedist.Client
	trendsEngine *trends.Engine
	mux          *http.ServeMux
}

func NewAPI(cfg config.Config, store *db.Store) *API {
	_ = os.MkdirAll(cfg.UploadedGamesDir, 0o755)
	_ = os.MkdirAll(cfg.UploadedCoversDir, 0o755)

	checker := healthcheck.NewChecker(cfg.UploadedGamesDir, filepath.Join(cfg.BuiltinAssetsDir, "hosted-games"))
	gdClient := gamedist.NewClient()
	a := &API{
		cfg:          cfg,
		store:        store,
		checker:      checker,
		gdClient:     gdClient,
		trendsEngine: trends.NewEngine(store, gdClient, checker),
		mux:          http.NewServeMux(),
	}
	a.registerRoutes()
	return a
}

func (a *API) StartBackgroundWorkers(ctx context.Context) {
	if a.trendsEngine != nil {
		go a.trendsEngine.StartScheduler(ctx)
	}
}

func (a *API) Handler() http.Handler {
	return a.corsMiddleware(a.mux)
}

func withCacheControl(next http.Handler, cacheControl string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", cacheControl)
		next.ServeHTTP(w, r)
	})
}

func (a *API) registerRoutes() {
	// Static covers only (HTML5 games are intentionally served ONLY on the isolated Sandbox port :8091)
	const coverCacheHeader = "public, max-age=604800, stale-while-revalidate=86400"
	builtinCovers := filepath.Join(a.cfg.BuiltinAssetsDir, "covers")
	a.mux.Handle("GET /uploads/covers/", withCacheControl(http.StripPrefix("/uploads/covers/", http.FileServer(http.Dir(a.cfg.UploadedCoversDir))), coverCacheHeader))
	a.mux.Handle("GET /covers/", withCacheControl(http.StripPrefix("/covers/", http.FileServer(http.Dir(builtinCovers))), coverCacheHeader))

	// Public API
	a.mux.HandleFunc("GET /api/health", a.handleHealth)
	a.mux.HandleFunc("GET /api/categories", a.handlePublicCategories)
	a.mux.HandleFunc("GET /api/games/featured", a.handleFeaturedGames)
	a.mux.HandleFunc("GET /api/games/by-slugs", a.handleGamesBySlugs)
	a.mux.HandleFunc("GET /api/games", a.handlePublicGames)
	a.mux.HandleFunc("GET /api/games/{slug}", a.handleGameDetail)
	a.mux.HandleFunc("POST /api/games/{slug}/play", a.handleRecordPlay)
	a.mux.HandleFunc("POST /api/games/{slug}/rate", a.handleRateGame)
	a.mux.HandleFunc("POST /api/games/{slug}/reports", a.handleCreateReport)
	a.mux.HandleFunc("GET /api/site-settings", a.handlePublicSiteSettings)
	a.mux.HandleFunc("GET /api/seo/ads-txt", a.handlePublicAdsTxt)
	a.mux.HandleFunc("GET /api/seo/verify-google", a.handlePublicVerifyGoogle)
	a.mux.HandleFunc("GET /api/seo/indexnow-key", a.handlePublicIndexNowKey)
	a.mux.HandleFunc("GET /internal/verify-admin-slug", a.handleInternalVerifyAdminSlug)

	// Admin Auth
	a.mux.HandleFunc("GET /api/admin/session", a.handleAdminSession)
	a.mux.HandleFunc("POST /api/admin/login", a.handleAdminLogin)
	a.mux.HandleFunc("POST /api/admin/logout", a.handleAdminLogout)

	// Admin Protected Routes
	a.mux.Handle("GET /api/admin/stats", a.requireAdmin(http.HandlerFunc(a.handleAdminStats)))
	a.mux.Handle("GET /api/admin/site-settings", a.requireAdmin(http.HandlerFunc(a.handleAdminGetSiteSettings)))
	a.mux.Handle("PUT /api/admin/site-settings", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateSiteSettings)))
	a.mux.Handle("GET /api/admin/security-settings", a.requireAdmin(http.HandlerFunc(a.handleAdminGetSecuritySettings)))
	a.mux.Handle("PUT /api/admin/security-settings", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateSecuritySettings)))
	a.mux.Handle("POST /api/admin/seo/indexnow-ping", a.requireAdmin(http.HandlerFunc(a.handleAdminIndexNowPing)))
	a.mux.Handle("GET /api/admin/audit-logs", a.requireAdmin(http.HandlerFunc(a.handleAdminAuditLogs)))
	a.mux.Handle("GET /api/admin/games", a.requireAdmin(http.HandlerFunc(a.handleAdminGames)))
	a.mux.Handle("POST /api/admin/games", a.requireAdmin(http.HandlerFunc(a.handleAdminCreateGame)))
	a.mux.Handle("POST /api/admin/games/batch", a.requireAdmin(http.HandlerFunc(a.handleAdminBatchGames)))
	a.mux.Handle("POST /api/admin/games/batch-import", a.requireAdmin(http.HandlerFunc(a.handleAdminBatchImport)))
	a.mux.Handle("POST /api/admin/games/check-health-all", a.requireAdmin(http.HandlerFunc(a.handleAdminCheckHealthAll)))
	a.mux.Handle("PUT /api/admin/games/{id}", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateGame)))
	a.mux.Handle("PATCH /api/admin/games/{id}/status", a.requireAdmin(http.HandlerFunc(a.handleAdminPatchGameStatus)))
	a.mux.Handle("PATCH /api/admin/games/{id}/featured", a.requireAdmin(http.HandlerFunc(a.handleAdminPatchGameFeatured)))
	a.mux.Handle("PATCH /api/admin/games/{id}/trend-pin", a.requireAdmin(http.HandlerFunc(a.handleAdminPatchGameTrendPin)))
	a.mux.Handle("POST /api/admin/games/{id}/check-health", a.requireAdmin(http.HandlerFunc(a.handleAdminCheckGameHealth)))
	a.mux.Handle("DELETE /api/admin/games/{id}", a.requireAdmin(http.HandlerFunc(a.handleAdminDeleteGame)))

	// Google Trends Banner & Auto-Discovery
	a.mux.Handle("GET /api/admin/trends/overview", a.requireAdmin(http.HandlerFunc(a.handleAdminGetTrendsOverview)))
	a.mux.Handle("PUT /api/admin/trends/settings", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateTrendSettings)))
	a.mux.Handle("POST /api/admin/trends/run", a.requireAdmin(http.HandlerFunc(a.handleAdminRunTrends)))

	// Admin Uploads & Cover Gen
	a.mux.Handle("POST /api/admin/upload/game-bundle", a.requireAdmin(http.HandlerFunc(a.handleAdminUploadBundle)))
	a.mux.Handle("POST /api/admin/upload/cover", a.requireAdmin(http.HandlerFunc(a.handleAdminUploadCover)))
	a.mux.Handle("POST /api/admin/generate-cover", a.requireAdmin(http.HandlerFunc(a.handleAdminGenerateCover)))

	// GameDistribution Official Catalog Integration
	a.mux.Handle("GET /api/admin/gamedistribution/catalog", a.requireAdmin(http.HandlerFunc(a.handleAdminGDCatalog)))
	a.mux.Handle("POST /api/admin/gamedistribution/sync", a.requireAdmin(http.HandlerFunc(a.handleAdminGDSync)))
	a.mux.Handle("POST /api/admin/gamedistribution/bulk-sync", a.requireAdmin(http.HandlerFunc(a.handleAdminGDBulkSync)))

	// Admin Reports Queue (P0)
	a.mux.Handle("GET /api/admin/reports", a.requireAdmin(http.HandlerFunc(a.handleAdminListReports)))
	a.mux.Handle("PATCH /api/admin/reports/{id}", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateReport)))

	// Admin Categories CRUD
	a.mux.Handle("GET /api/admin/categories", a.requireAdmin(http.HandlerFunc(a.handleAdminCategories)))
	a.mux.Handle("POST /api/admin/categories", a.requireAdmin(http.HandlerFunc(a.handleAdminCreateCategory)))
	a.mux.Handle("PUT /api/admin/categories/{id}", a.requireAdmin(http.HandlerFunc(a.handleAdminUpdateCategory)))
	a.mux.Handle("DELETE /api/admin/categories/{id}", a.requireAdmin(http.HandlerFunc(a.handleAdminDeleteCategory)))
}

func (a *API) corsMiddleware(next http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, o := range a.cfg.AllowedOrigins {
		allowed[o] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && allowed[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Vary", "Origin")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (a *API) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sess, ok := auth.GetAuthenticatedAdmin(r, a.cfg.SessionSecret)
		if !ok {
			writeError(w, http.StatusUnauthorized, "请先登录管理后台后再执行此操作")
			return
		}
		ctx := context.WithValue(r.Context(), adminCtxKey, sess.Username)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func adminActor(r *http.Request) string {
	if v, ok := r.Context().Value(adminCtxKey).(string); ok && v != "" {
		return v
	}
	return "admin"
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 4<<20))
	return dec.Decode(dst)
}

func parsePathID(r *http.Request, name string) (int64, bool) {
	val, err := strconv.ParseInt(r.PathValue(name), 10, 64)
	return val, err == nil && val > 0
}

func queryInt(r *http.Request, key string, fallback int) int {
	raw := strings.TrimSpace(r.URL.Query().Get(key))
	if raw == "" {
		return fallback
	}
	if n, err := strconv.Atoi(raw); err == nil {
		return n
	}
	return fallback
}

func isSafeURL(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return false
	}
	if strings.HasPrefix(trimmed, "/") {
		return !strings.HasPrefix(trimmed, "//") && !strings.Contains(trimmed, "..")
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return false
	}
	return (parsed.Scheme == "http" || parsed.Scheme == "https") && parsed.Host != ""
}
