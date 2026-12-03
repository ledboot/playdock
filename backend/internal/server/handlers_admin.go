package server

import (
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/models"
	"github.com/playdock/game-hub-backend/internal/uploads"
)

func (a *API) handleAdminSession(w http.ResponseWriter, r *http.Request) {
	if sess, ok := auth.GetAuthenticatedAdmin(r, a.cfg.SessionSecret); ok {
		writeJSON(w, http.StatusOK, map[string]any{
			"authenticated": true,
			"username":      sess.Username,
		})
		return
	}
	resp := map[string]any{"authenticated": false}
	if !a.cfg.IsProduction {
		hint := "请使用 .env 配置的密码"
		if a.cfg.AdminPassword == "admin123" {
			hint = "admin123"
		}
		resp["devHint"] = map[string]string{
			"username":     a.cfg.AdminUsername,
			"passwordHint": hint,
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

func (a *API) handleAdminLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	username := strings.TrimSpace(body.Username)
	if username == "" || body.Password == "" {
		writeError(w, http.StatusBadRequest, "请输入管理员账号和密码")
		return
	}
	ok, err := a.store.VerifyAdmin(r.Context(), username, body.Password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "登录校验异常")
		return
	}
	if !ok {
		writeError(w, http.StatusUnauthorized, "账号或密码不正确，请检查后重试")
		return
	}
	token, err := auth.CreateToken(username, a.cfg.SessionSecret)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "创建会话失败")
		return
	}
	auth.SetSessionCookie(w, token, a.cfg.IsProduction)
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": true,
		"username":      username,
	})
}

func (a *API) handleAdminLogout(w http.ResponseWriter, _ *http.Request) {
	auth.ClearSessionCookie(w)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (a *API) handleAdminStats(w http.ResponseWriter, r *http.Request) {
	stats, err := a.store.GetAdminStats(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取统计数据失败")
		return
	}
	writeJSON(w, http.StatusOK, stats)
}

func (a *API) handleAdminAuditLogs(w http.ResponseWriter, r *http.Request) {
	logs, err := a.store.ListAuditLogs(r.Context(), queryInt(r, "limit", 60))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取操作日志失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": logs})
}

func (a *API) handleAdminGames(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	res, err := a.store.ListGames(r.Context(), models.GameListQuery{
		Status:       q.Get("status"),
		Category:     q.Get("category"),
		SourceType:   q.Get("sourceType"),
		Provider:     q.Get("provider"),
		HealthStatus: q.Get("healthStatus"),
		MobileOnly:   q.Get("mobileOnly") == "true" || q.Get("mobileOnly") == "1",
		Q:            q.Get("q"),
		Sort:         q.Get("sort"),
		Page:         queryInt(r, "page", 1),
		PageSize:     queryInt(r, "pageSize", 20),
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取游戏库失败")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (a *API) handleAdminCreateGame(w http.ResponseWriter, r *http.Request) {
	var input models.GameInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "提交的游戏数据格式无效")
		return
	}
	if !isSafeURL(input.PlayURL) {
		writeError(w, http.StatusBadRequest, "游戏运行地址无效，请上传游戏包或填写 http(s) / 站内路径")
		return
	}
	if strings.TrimSpace(input.CoverURL) == "" {
		gen, err := uploads.GenerateStudioCoverSVG(input.Title, "精选游戏", "#1E5EFF", a.cfg.UploadedCoversDir)
		if err == nil {
			input.CoverURL = gen.CoverURL
		}
	}
	if !isSafeURL(input.CoverURL) {
		writeError(w, http.StatusBadRequest, "封面图片地址格式无效")
		return
	}
	game, err := a.store.CreateGame(r.Context(), input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"game": game})
}

func (a *API) handleAdminUpdateGame(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	var input models.GameInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "提交的数据格式无效")
		return
	}
	if input.PlayURL != "" && !isSafeURL(input.PlayURL) {
		writeError(w, http.StatusBadRequest, "游戏运行地址格式无效")
		return
	}
	if input.CoverURL != "" && !isSafeURL(input.CoverURL) {
		writeError(w, http.StatusBadRequest, "封面图片地址格式无效")
		return
	}

	existing, _ := a.store.GetGameByID(r.Context(), id)
	updated, err := a.store.UpdateGame(r.Context(), id, input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到要编辑的游戏")
		return
	}
	if existing != nil && existing.BundleDir != nil && input.BundleDir != nil && *existing.BundleDir != *input.BundleDir {
		uploads.DeleteHostedBundleIfOwned(existing.BundleDir, a.cfg.UploadedGamesDir)
	}
	writeJSON(w, http.StatusOK, map[string]any{"game": updated})
}

func (a *API) handleAdminPatchGameStatus(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	var body struct {
		Status string `json:"status"`
	}
	if err := decodeJSON(r, &body); err != nil || (body.Status != "draft" && body.Status != "published" && body.Status != "archived") {
		writeError(w, http.StatusBadRequest, "无效的状态值")
		return
	}
	updated, err := a.store.UpdateGameStatus(r.Context(), id, body.Status, adminActor(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "更新状态失败")
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"game": updated})
}

func (a *API) handleAdminPatchGameFeatured(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	var body struct {
		Featured bool `json:"featured"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请求参数错误")
		return
	}
	updated, err := a.store.UpdateGameFeatured(r.Context(), id, body.Featured, adminActor(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "切换精选状态失败")
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"game": updated})
}

func (a *API) handleAdminDeleteGame(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	deleted, err := a.store.DeleteGame(r.Context(), id, adminActor(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "删除游戏失败")
		return
	}
	if deleted == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}
	uploads.DeleteHostedBundleIfOwned(deleted.BundleDir, a.cfg.UploadedGamesDir)
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "deletedId": id})
}

// P0: Batch operations (publish / archive / draft / set_category / delete)
func (a *API) handleAdminBatchGames(w http.ResponseWriter, r *http.Request) {
	var input models.BatchActionInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "批量操作参数无效")
		return
	}
	affected, deletedBundles, err := a.store.BatchUpdateGames(r.Context(), input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	for _, b := range deletedBundles {
		uploads.DeleteHostedBundleIfOwned(b, a.cfg.UploadedGamesDir)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"affected": affected,
	})
}

// P0: Bulk JSON Import (up to 100 games at once)
func (a *API) handleAdminBatchImport(w http.ResponseWriter, r *http.Request) {
	var input models.BatchImportInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "JSON 格式解析失败，请确认包含 items 数组")
		return
	}
	if len(input.Items) == 0 {
		writeError(w, http.StatusBadRequest, "导入列表为空")
		return
	}
	if len(input.Items) > 100 {
		writeError(w, http.StatusBadRequest, "单次批量导入最多支持 100 款游戏")
		return
	}

	result := models.BatchImportResult{
		Games:  make([]models.Game, 0),
		Errors: make([]models.BatchImportError, 0),
	}
	actor := adminActor(r)

	for idx, item := range input.Items {
		if !isSafeURL(item.PlayURL) {
			result.Failed++
			result.Errors = append(result.Errors, models.BatchImportError{
				Index: idx,
				Title: item.Title,
				Error: "无效的游戏运行地址 playUrl",
			})
			continue
		}
		if strings.TrimSpace(item.CoverURL) == "" {
			gen, err := uploads.GenerateStudioCoverSVG(item.Title, item.CategorySlug, "#1E5EFF", a.cfg.UploadedCoversDir)
			if err == nil {
				item.CoverURL = gen.CoverURL
			}
		}
		if !isSafeURL(item.CoverURL) {
			result.Failed++
			result.Errors = append(result.Errors, models.BatchImportError{
				Index: idx,
				Title: item.Title,
				Error: "无效的封面图地址 coverUrl",
			})
			continue
		}
		if item.SourceType == "" {
			if strings.HasPrefix(item.PlayURL, "/hosted-games/") {
				item.SourceType = "hosted"
			} else {
				item.SourceType = "external"
			}
		}
		created, err := a.store.CreateGame(r.Context(), item, actor)
		if err != nil {
			result.Failed++
			result.Errors = append(result.Errors, models.BatchImportError{
				Index: idx,
				Title: item.Title,
				Error: err.Error(),
			})
			continue
		}
		result.Imported++
		result.Games = append(result.Games, *created)
	}

	_ = a.store.AddAuditLog(r.Context(), actor, "批量导入游戏", "batch",
		fmt.Sprintf("成功 %d 款 / 失败 %d 款", result.Imported, result.Failed),
		"通过 JSON 批量导入工具写入游戏库")
	writeJSON(w, http.StatusOK, result)
}

// P0: Single game link/embed health check
func (a *API) handleAdminCheckGameHealth(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的游戏 ID")
		return
	}
	game, err := a.store.GetGameByID(r.Context(), id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取游戏信息失败")
		return
	}
	if game == nil {
		writeError(w, http.StatusNotFound, "未找到该游戏")
		return
	}

	check := a.checker.CheckGame(r.Context(), game.SourceType, game.PlayURL)
	updated, err := a.store.UpdateGameHealth(r.Context(), game.ID, check.Status, check.Detail)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "保存检测结果失败")
		return
	}
	_ = a.store.AddAuditLog(r.Context(), adminActor(r), "可用性巡检", "game", game.Title,
		fmt.Sprintf("结果: %s（%s）", check.Status, check.Detail))
	writeJSON(w, http.StatusOK, map[string]any{"result": updated})
}

// P0: Check all games health
func (a *API) handleAdminCheckHealthAll(w http.ResponseWriter, r *http.Request) {
	list, err := a.store.ListGames(r.Context(), models.GameListQuery{
		Status:   "all",
		Page:     1,
		PageSize: 100,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取游戏列表失败")
		return
	}
	results := make([]models.HealthCheckResult, 0, len(list.Items))
	okCount, issueCount := 0, 0
	for _, g := range list.Items {
		res := a.checker.CheckGame(r.Context(), g.SourceType, g.PlayURL)
		updated, err := a.store.UpdateGameHealth(r.Context(), g.ID, res.Status, res.Detail)
		if err == nil && updated != nil {
			results = append(results, *updated)
			if res.Status == "ok" {
				okCount++
			} else {
				issueCount++
			}
		}
	}
	_ = a.store.AddAuditLog(r.Context(), adminActor(r), "全量可用性巡检", "platform",
		fmt.Sprintf("共巡检 %d 款游戏", len(results)),
		fmt.Sprintf("正常 %d 款，异常/禁止嵌入 %d 款", okCount, issueCount))
	writeJSON(w, http.StatusOK, map[string]any{
		"checked":    len(results),
		"okCount":    okCount,
		"issueCount": issueCount,
		"results":    results,
	})
}

// P0: Admin broken-game reports queue
func (a *API) handleAdminListReports(w http.ResponseWriter, r *http.Request) {
	status := r.URL.Query().Get("status")
	items, err := a.store.ListReports(r.Context(), status)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取反馈工单失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (a *API) handleAdminUpdateReport(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的工单 ID")
		return
	}
	var input models.UpdateReportInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "参数格式错误")
		return
	}
	updated, err := a.store.UpdateReport(r.Context(), id, input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到该工单")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"report": updated})
}

// Uploads
func (a *API) handleAdminUploadBundle(w http.ResponseWriter, r *http.Request) {
	maxBytes := a.cfg.MaxGameBundleMB << 20
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes+2<<20)
	if err := r.ParseMultipartForm(maxBytes); err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, fmt.Sprintf("上传文件超过 %dMB 限制", a.cfg.MaxGameBundleMB))
		return
	}
	file, header, err := r.FormFile("bundle")
	if err != nil {
		writeError(w, http.StatusBadRequest, "请选择要上传的 .zip 游戏包或 .html 文件")
		return
	}
	defer func() { _ = file.Close() }()

	data, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "读取上传文件失败")
		return
	}
	if int64(len(data)) > maxBytes {
		writeError(w, http.StatusRequestEntityTooLarge, fmt.Sprintf("游戏包大小不能超过 %dMB", a.cfg.MaxGameBundleMB))
		return
	}

	preferredSlug := r.FormValue("slug")
	res, err := uploads.ExtractGameBundle(data, header.Filename, a.cfg.UploadedGamesDir, preferredSlug, a.cfg.SandboxPublicURL)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	_ = a.store.AddAuditLog(r.Context(), adminActor(r), "上传游戏资源包", "bundle", header.Filename,
		fmt.Sprintf("已安全解压 %d 个文件至独立沙箱目录 %s", res.FileCount, res.BundleDir))
	writeJSON(w, http.StatusCreated, res)
}

func (a *API) handleAdminUploadCover(w http.ResponseWriter, r *http.Request) {
	maxBytes := a.cfg.MaxCoverImageMB << 20
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes+1<<20)
	if err := r.ParseMultipartForm(maxBytes); err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, fmt.Sprintf("封面图超过 %dMB 限制", a.cfg.MaxCoverImageMB))
		return
	}
	file, header, err := r.FormFile("cover")
	if err != nil {
		writeError(w, http.StatusBadRequest, "请选择要上传的封面图片")
		return
	}
	defer func() { _ = file.Close() }()

	data, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "读取封面图片失败")
		return
	}
	res, err := uploads.SaveCoverImage(data, header.Filename, a.cfg.UploadedCoversDir)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (a *API) handleAdminGenerateCover(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Title        string `json:"title"`
		CategoryName string `json:"categoryName"`
		AccentColor  string `json:"accentColor"`
	}
	_ = decodeJSON(r, &body)
	res, err := uploads.GenerateStudioCoverSVG(body.Title, body.CategoryName, body.AccentColor, a.cfg.UploadedCoversDir)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "生成封面失败")
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

// Categories CRUD
func (a *API) handleAdminCategories(w http.ResponseWriter, r *http.Request) {
	items, err := a.store.ListCategories(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取分类失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (a *API) handleAdminCreateCategory(w http.ResponseWriter, r *http.Request) {
	var input models.CategoryInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "参数格式错误")
		return
	}
	created, err := a.store.CreateCategory(r.Context(), input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"category": created})
}

func (a *API) handleAdminUpdateCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的分类 ID")
		return
	}
	var input models.CategoryInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "参数格式错误")
		return
	}
	updated, err := a.store.UpdateCategory(r.Context(), id, input, adminActor(r))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if updated == nil {
		writeError(w, http.StatusNotFound, "未找到该分类")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"category": updated})
}

func (a *API) handleAdminDeleteCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := parsePathID(r, "id")
	if !ok {
		writeError(w, http.StatusBadRequest, "无效的分类 ID")
		return
	}
	deleted, err := a.store.DeleteCategory(r.Context(), id, adminActor(r))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "删除分类失败")
		return
	}
	if !deleted {
		writeError(w, http.StatusNotFound, "未找到该分类")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
