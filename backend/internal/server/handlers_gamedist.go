package server

import (
	"net/http"

	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/models"
)

func (a *API) handleAdminGDCatalog(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	items, err := a.gdClient.FetchCatalog(r.Context(), gamedist.FetchParams{
		Collection: q.Get("collection"),
		Category:   q.Get("category"),
		SubType:    q.Get("subType"),
		Tag:        q.Get("tag"),
		Mobile:     q.Get("mobile"),
		Amount:     queryInt(r, "amount", 24),
		Page:       queryInt(r, "page", 1),
	})
	if err != nil {
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}

	md5s := make([]string, 0, len(items))
	for _, it := range items {
		md5s = append(md5s, it.Md5)
	}
	existingMap, err := a.store.GetExistingGDExternalIDs(r.Context(), md5s)
	if err == nil {
		for i := range items {
			if existingMap[items[i].Md5] {
				items[i].AlreadyImported = true
			}
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"items": items,
	})
}

func (a *API) handleAdminGDSync(w http.ResponseWriter, r *http.Request) {
	var req models.GDSyncRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "同步请求参数格式无效")
		return
	}
	if req.Amount < 1 {
		req.Amount = 24
	}
	if req.Page < 1 {
		req.Page = 1
	}

	items, err := a.gdClient.FetchCatalog(r.Context(), gamedist.FetchParams{
		Collection: req.Collection,
		Category:   req.Category,
		SubType:    req.SubType,
		Tag:        req.Tag,
		Mobile:     req.Mobile,
		Amount:     req.Amount,
		Page:       req.Page,
	})
	if err != nil {
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}

	if len(req.SelectedMd5s) > 0 {
		selected := make(map[string]bool, len(req.SelectedMd5s))
		for _, m := range req.SelectedMd5s {
			selected[m] = true
		}
		filtered := make([]gamedist.PreviewItem, 0, len(req.SelectedMd5s))
		for _, it := range items {
			if selected[it.Md5] {
				filtered = append(filtered, it)
			}
		}
		items = filtered
	}

	if len(items) == 0 {
		writeError(w, http.StatusBadRequest, "没有匹配的可导入游戏条目")
		return
	}

	res, err := a.store.UpsertGameDistributionItems(
		r.Context(),
		items,
		req.AutoPublish,
		req.FeatureCount,
		adminActor(r),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "写入数据库失败: "+err.Error())
		return
	}
	writeJSON(w, http.StatusOK, res)
}
