package server

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/models"
)

const (
	bulkPageSize        = 100
	bulkBatchSize       = 100
	bulkDefaultPages    = 3
	bulkMaxPages        = 10
	bulkDefaultMaxTotal = 600
	bulkRequestGap      = 250 * time.Millisecond
	bulkTimeout         = 5 * time.Minute
)

// defaultBulkCategories spans every upstream category the importer maps to a
// storefront lane, so one bulk run leaves all lanes populated instead of
// stacking the whole catalog into whichever category happened to be first.
var defaultBulkCategories = []string{
	"Action", "Adventure", "Arcade", "Agility", "Puzzle", "Strategy",
	"Racing & Driving", "Shooter", "Battle", "Sports", "Basketball",
	"Soccer", "Cards", "Board", "Mahjong", "Simulation", "Casual",
}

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

// handleAdminGDBulkSync walks the upstream catalog page by page across every
// storefront category, de-duplicates by upstream md5, and upserts in batches.
// It exists because the single-page sync endpoint only ever imports ~24-100
// titles per manual click, which keeps the store stuck at a demo-sized catalog.
func (a *API) handleAdminGDBulkSync(w http.ResponseWriter, r *http.Request) {
	var req models.BulkGDSyncRequest
	if err := decodeJSON(r, &req); err != nil && !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "批量同步请求参数格式无效")
		return
	}

	categories := make([]string, 0, len(req.Categories))
	for _, c := range req.Categories {
		if v := strings.TrimSpace(c); v != "" {
			categories = append(categories, v)
		}
	}
	if len(categories) == 0 {
		categories = defaultBulkCategories
	}

	pages := req.PagesPerCategory
	if pages < 1 {
		pages = bulkDefaultPages
	}
	if pages > bulkMaxPages {
		pages = bulkMaxPages
	}

	amount := req.AmountPerPage
	if amount < 1 || amount > bulkPageSize {
		amount = bulkPageSize
	}

	maxTotal := req.MaxTotal
	if maxTotal < 1 {
		maxTotal = bulkDefaultMaxTotal
	}

	mobile := strings.TrimSpace(req.Mobile)
	if mobile == "" {
		mobile = "all"
	}

	ctx, cancel := context.WithTimeout(r.Context(), bulkTimeout)
	defer cancel()

	actor := adminActor(r)
	seen := make(map[string]struct{}, maxTotal)
	batch := make([]gamedist.PreviewItem, 0, bulkBatchSize)
	result := &models.BulkGDSyncResult{
		Categories: categories,
		ByCategory: make(map[string]int, len(categories)),
		Errors:     make([]string, 0),
	}

	flush := func() {
		if len(batch) == 0 {
			return
		}
		res, err := a.store.UpsertGameDistributionItems(ctx, batch, req.AutoPublish, req.FeatureCount, actor)
		if err != nil {
			result.Errors = append(result.Errors, err.Error())
			batch = batch[:0]
			return
		}
		result.Imported += res.Imported
		result.Updated += res.Updated
		result.Written += res.Fetched
		batch = batch[:0]
	}

	for _, category := range categories {
		if ctx.Err() != nil || len(seen) >= maxTotal {
			break
		}
		for page := 1; page <= pages; page++ {
			items, err := a.gdClient.FetchCatalog(ctx, gamedist.FetchParams{
				Collection: "all",
				Category:   category,
				SubType:    "all",
				Mobile:     mobile,
				Amount:     amount,
				Page:       page,
			})
			result.Requests++
			if err != nil {
				result.Errors = append(result.Errors, category+" p"+strconv.Itoa(page)+": "+err.Error())
				break
			}
			if len(items) == 0 {
				break
			}
			result.Fetched += len(items)

			added := 0
			for _, item := range items {
				if len(seen) >= maxTotal {
					break
				}
				if _, dup := seen[item.Md5]; dup {
					continue
				}
				seen[item.Md5] = struct{}{}
				batch = append(batch, item)
				added++
			}
			result.ByCategory[category] += added

			if len(batch) >= bulkBatchSize {
				flush()
			}
			if added == 0 {
				// Every title on this page was already imported; deeper pages
				// of the same category will be too, so move on.
				break
			}
			time.Sleep(bulkRequestGap)
		}
	}
	flush()

	result.Total = len(seen)
	writeJSON(w, http.StatusOK, result)
}
