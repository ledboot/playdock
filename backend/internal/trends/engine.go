package trends

import (
	"context"
	"errors"
	"fmt"
	"hash/fnv"
	"log"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/gamedist"
	"github.com/playdock/game-hub-backend/internal/healthcheck"
	"github.com/playdock/game-hub-backend/internal/models"
)

var CoreH5SeedKeywords = []string{
	"christmas puzzle", "io game", "motocross game", "chess online",
	"solitaire", "mahjong connect", "idle tycoon", "8 ball pool",
	"tower defense", "3d car racing", "snake game", "2048 game",
	"tennis game", "golf game", "soccer game", "volleyball game",
}

var stopWords = map[string]bool{
	"the": true, "and": true, "for": true, "with": true, "from": true,
	"into": true, "your": true, "this": true, "that": true, "play": true,
}

type Engine struct {
	store    *db.Store
	gdClient *gamedist.Client
	checker  *healthcheck.Checker
	mu       sync.Mutex
	running  atomic.Bool
}

func NewEngine(store *db.Store, gdClient *gamedist.Client, checker *healthcheck.Checker) *Engine {
	return &Engine{
		store:    store,
		gdClient: gdClient,
		checker:  checker,
	}
}

func (e *Engine) IsRunning() bool {
	return e.running.Load()
}

func (e *Engine) StartScheduler(ctx context.Context) {
	select {
	case <-ctx.Done():
		return
	case <-time.After(2 * time.Minute):
	}

	e.maybeRunScheduled(ctx)

	ticker := time.NewTicker(15 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			e.maybeRunScheduled(ctx)
		}
	}
}

func (e *Engine) maybeRunScheduled(ctx context.Context) {
	if e.IsRunning() {
		return
	}
	settings, err := e.store.GetTrendSettings(ctx)
	if err != nil || !settings.Enabled {
		return
	}
	lastRun, err := e.store.GetLastTrendRunTime(ctx)
	if err != nil {
		return
	}
	if lastRun == nil || time.Since(*lastRun) >= time.Duration(settings.IntervalHours)*time.Hour {
		if _, runErr := e.RunNow(ctx, "scheduled", "scheduler"); runErr != nil {
			log.Printf("[trends] scheduled sync finished with warning: %v", runErr)
		}
	}
}

func (e *Engine) NextScheduledAt(ctx context.Context) *time.Time {
	settings, err := e.store.GetTrendSettings(ctx)
	if err != nil || !settings.Enabled {
		return nil
	}
	lastRun, err := e.store.GetLastTrendRunTime(ctx)
	if err != nil {
		return nil
	}
	now := time.Now().UTC()
	if lastRun == nil {
		t := now.Add(2 * time.Minute)
		return &t
	}
	next := lastRun.Add(time.Duration(settings.IntervalHours) * time.Hour)
	if next.Before(now) {
		t := now.Add(15 * time.Minute)
		return &t
	}
	return &next
}

func (e *Engine) buildProviders(settings models.TrendSettings) []Provider {
	var providers []Provider
	if settings.EnableGoogleRSS {
		providers = append(providers, NewGoogleRSSProvider())
	}
	if settings.EnableGoogleAutocomplete {
		providers = append(providers, NewGoogleAutocompleteProvider())
	}
	if settings.EnableBigQuery && settings.BigQueryProjectID != "" && settings.BigQueryCredentialsJSON != "" {
		providers = append(providers, NewBigQueryTrendsProvider(settings.BigQueryProjectID, settings.BigQueryCredentialsJSON))
	}
	if settings.EnableSerpAPI && settings.SerpAPIKey != "" {
		providers = append(providers, NewSerpAPIProvider(settings.SerpAPIKey))
	}
	return providers
}

func (e *Engine) RunNow(ctx context.Context, triggerType, actor string) (*models.TrendRun, error) {
	if !e.running.CompareAndSwap(false, true) {
		return nil, errors.New("Google 趋势同步任务正在执行中，请稍后再试")
	}
	defer e.running.Store(false)

	e.mu.Lock()
	defer e.mu.Unlock()

	startedAt := time.Now().UTC()
	settings, err := e.store.GetTrendSettings(ctx)
	if err != nil {
		return nil, err
	}

	providers := e.buildProviders(settings)
	providersUsed := make([]string, 0, len(providers))
	providerErrors := make(map[string]string)
	var rawSignals []models.TrendSignal

	for _, prov := range providers {
		providersUsed = append(providersUsed, prov.Name())
		sigs, pErr := prov.FetchSignals(ctx, settings.Geos, CoreH5SeedKeywords)
		if pErr != nil {
			providerErrors[prov.Name()] = pErr.Error()
			continue
		}
		rawSignals = append(rawSignals, sigs...)
	}

	rawSignals = append(rawSignals, seasonalSignals(startedAt)...)
	aggregated := AggregateSignals(rawSignals)

	published, err := e.store.ListTrendGameSnapshots(ctx, "published")
	if err != nil {
		return nil, err
	}
	archived, err := e.store.ListTrendGameSnapshots(ctx, "archived")
	if err != nil {
		return nil, err
	}

	var discovered []models.TrendDiscoveredItem
	if settings.AutoDiscoverMode != "off" && settings.MaxDiscoverPerRun > 0 {
		discovered = e.discoverWebH5Games(ctx, settings, aggregated, published, archived)
		if settings.AutoDiscoverMode == "publish" && len(discovered) > 0 {
			if refreshed, rErr := e.store.ListTrendGameSnapshots(ctx, "published"); rErr == nil {
				published = refreshed
			}
		}
	}

	scores := ScorePublishedGames(published, aggregated, startedAt)
	picks := SelectBannerGames(published, scores, settings, startedAt)

	bannerIDs := make([]int64, 0, len(picks))
	for _, p := range picks {
		bannerIDs = append(bannerIDs, p.GameID)
	}

	if err := e.store.ApplyTrendBannerUpdates(ctx, scores, bannerIDs, startedAt); err != nil {
		return nil, err
	}

	status := "ok"
	if len(providerErrors) > 0 {
		if len(providerErrors) >= len(providers) && len(providers) > 0 {
			status = "error"
		} else {
			status = "partial"
		}
	}

	topSignals := aggregated
	if len(topSignals) > 25 {
		topSignals = topSignals[:25]
	}

	finishedAt := time.Now().UTC()
	summary := fmt.Sprintf("采集 %d 条外部趋势信号，更新首页 %d 席 Banner，自动发现 %d 款 H5 游戏",
		len(aggregated), len(picks), len(discovered))

	run := models.TrendRun{
		TriggerType:     triggerType,
		Actor:           actor,
		Status:          status,
		ProvidersUsed:   providersUsed,
		SignalCount:     len(aggregated),
		BannerUpdated:   len(picks),
		DiscoveredCount: len(discovered),
		Summary:         summary,
		Details: models.TrendRunDetails{
			TopSignals:     topSignals,
			BannerPicks:    picks,
			Discovered:     discovered,
			ProviderErrors: providerErrors,
		},
		StartedAt:  startedAt,
		FinishedAt: finishedAt,
	}

	if id, iErr := e.store.InsertTrendRun(ctx, run); iErr == nil {
		run.ID = id
	}
	_ = e.store.AddAuditLog(ctx, actor, "Google 趋势刷新首页 Banner", "trends", "homepage_banner", summary)

	return &run, nil
}

func seasonalSignals(now time.Time) []models.TrendSignal {
	switch now.Month() {
	case time.December, time.January:
		return []models.TrendSignal{
			{Term: "christmas", DisplayTerm: "Christmas Games (Seasonal)", Source: "seasonal", Score: 28, Velocity: 1.25, ObservedAt: now},
			{Term: "winter", DisplayTerm: "Winter Games (Seasonal)", Source: "seasonal", Score: 20, Velocity: 1.15, ObservedAt: now},
			{Term: "santa", DisplayTerm: "Santa Games (Seasonal)", Source: "seasonal", Score: 18, Velocity: 1.15, ObservedAt: now},
		}
	case time.October:
		return []models.TrendSignal{
			{Term: "halloween", DisplayTerm: "Halloween Games (Seasonal)", Source: "seasonal", Score: 26, Velocity: 1.2, ObservedAt: now},
		}
	case time.February:
		return []models.TrendSignal{
			{Term: "valentine", DisplayTerm: "Valentine Games (Seasonal)", Source: "seasonal", Score: 22, Velocity: 1.15, ObservedAt: now},
		}
	case time.November:
		return []models.TrendSignal{
			{Term: "thanksgiving", DisplayTerm: "Thanksgiving Games (Seasonal)", Source: "seasonal", Score: 22, Velocity: 1.15, ObservedAt: now},
		}
	default:
		return nil
	}
}

func ScorePublishedGames(
	snapshots []db.TrendGameSnapshot,
	signals []models.TrendSignal,
	now time.Time,
) map[int64]db.ScoreUpdate {
	out := make(map[int64]db.ScoreUpdate, len(snapshots))

	for _, g := range snapshots {
		type sigHit struct {
			contrib float64
			sig     models.TrendSignal
		}
		var hits []sigHit

		for _, sig := range signals {
			w := matchSignalToSnapshot(sig.Term, g)
			if w <= 0 {
				continue
			}
			contrib := sig.Score * sig.Velocity * w
			hits = append(hits, sigHit{contrib: contrib, sig: sig})
		}

		sort.Slice(hits, func(i, j int) bool {
			return hits[i].contrib > hits[j].contrib
		})

		totalScore := 0.0
		var reasons []string
		limit := 3
		if len(hits) < limit {
			limit = len(hits)
		}
		for i := 0; i < limit; i++ {
			weightFactor := 1.0
			if i == 1 {
				weightFactor = 0.45
			} else if i == 2 {
				weightFactor = 0.25
			}
			totalScore += hits[i].contrib * weightFactor
			reasons = append(reasons, formatSignalReason(hits[i].sig))
		}

		// Small deterministic daily baseline so un-hit healthy games still rotate safely
		totalScore += dailyHashJitter(g.Slug, now)

		reasonText := ""
		if len(reasons) > 0 {
			reasonText = strings.Join(reasons, " · ")
		} else if g.SourceType == "hosted" {
			reasonText = "PlayDock Original Spotlight"
		}

		out[g.ID] = db.ScoreUpdate{
			Score:  roundScore(totalScore),
			Reason: reasonText,
		}
	}

	return out
}

func formatSignalReason(sig models.TrendSignal) string {
	label := "Google"
	switch {
	case strings.Contains(sig.Source, "serpapi"):
		label = "Google Trends"
	case strings.Contains(sig.Source, "bigquery"):
		label = "BigQuery Trends"
	case strings.Contains(sig.Source, "google_rss"):
		label = "Google Hot"
	case strings.Contains(sig.Source, "google_autocomplete"):
		label = "Google Search"
	case sig.Source == "seasonal":
		label = "Seasonal"
	}
	term := sig.DisplayTerm
	if strings.TrimSpace(term) == "" {
		term = sig.Term
	}
	if sig.Traffic != "" {
		return fmt.Sprintf("%s: %s (%s)", label, term, sig.Traffic)
	}
	return fmt.Sprintf("%s: %s", label, term)
}

func matchSignalToSnapshot(term string, g db.TrendGameSnapshot) float64 {
	cleanTerm := strings.ToLower(strings.TrimSpace(term))
	if cleanTerm == "" {
		return 0
	}

	title := strings.ToLower(strings.TrimSpace(g.TitleEn))
	if title == "" {
		title = strings.ToLower(strings.TrimSpace(g.Title))
	}
	slugWords := strings.ToLower(strings.ReplaceAll(g.Slug, "-", " "))
	tagsLower := strings.ToLower(strings.Join(g.TagsEn, " "))
	keywordsLower := strings.ToLower(strings.Join(g.TrendKeywords, " "))
	primary := strings.TrimSpace(title + " " + slugWords + " " + tagsLower + " " + keywordsLower)
	secondary := strings.ToLower(strings.TrimSpace(g.DescriptionEn + " " + strings.ReplaceAll(g.CategorySlug, "-", " ")))

	for _, kw := range g.TrendKeywords {
		if strings.EqualFold(strings.TrimSpace(kw), cleanTerm) {
			return 1.0
		}
	}
	if title == cleanTerm {
		return 1.0
	}
	if strings.Contains(primary, cleanTerm) {
		return 0.85
	}

	tokens := meaningfulTokens(cleanTerm)
	if len(tokens) >= 2 {
		matchedPrimary := 0
		for _, tok := range tokens {
			if strings.Contains(primary, tok) {
				matchedPrimary++
			}
		}
		if matchedPrimary == len(tokens) || matchedPrimary >= 2 {
			return 0.72
		}
		if matchedPrimary == 1 {
			for _, tok := range tokens {
				if len([]rune(tok)) >= 4 && strings.Contains(primary, tok) {
					return 0.42
				}
			}
		}
	} else if len(tokens) == 1 && len([]rune(tokens[0])) >= 4 && strings.Contains(primary, tokens[0]) {
		return 0.75
	}

	if strings.Contains(secondary, cleanTerm) {
		return 0.35
	}
	return 0
}

func meaningfulTokens(term string) []string {
	fields := strings.Fields(strings.ToLower(term))
	var out []string
	for _, f := range fields {
		f = strings.Trim(f, ".,!?;:\"'()[]")
		if len([]rune(f)) < 2 || stopWords[f] {
			continue
		}
		out = append(out, f)
	}
	return out
}

func effectiveBannerScore(g db.TrendGameSnapshot, rawScore float64, cooldownDays int, now time.Time) float64 {
	effective := rawScore
	if cooldownDays > 0 && g.BannerLastShownAt != nil {
		cutoff := now.Add(-time.Duration(cooldownDays) * 24 * time.Hour)
		if g.BannerLastShownAt.After(cutoff) && g.BannerStreakDays > 0 {
			penalty := float64(g.BannerStreakDays) * 14.0
			if penalty > 55.0 {
				penalty = 55.0
			}
			effective -= penalty
		}
	}
	return effective
}

func dailyHashJitter(slug string, now time.Time) float64 {
	h := fnv.New64a()
	_, _ = h.Write([]byte(slug + "|" + now.UTC().Format("2006-01-02")))
	val := float64(h.Sum64()%1500) / 1000.0
	return val
}

func roundScore(v float64) float64 {
	return float64(int64(v*100+0.5)) / 100.0
}

func SelectBannerGames(
	snapshots []db.TrendGameSnapshot,
	scores map[int64]db.ScoreUpdate,
	settings models.TrendSettings,
	now time.Time,
) []models.TrendBannerPick {
	const maxBannerSlots = 6

	type candidate struct {
		snap     db.TrendGameSnapshot
		rawScore float64
		effScore float64
		reason   string
	}

	var cands []candidate
	for _, g := range snapshots {
		if g.HealthStatus != "ok" {
			continue
		}
		upd := scores[g.ID]
		eff := effectiveBannerScore(g, upd.Score, settings.CooldownDays, now)
		cands = append(cands, candidate{
			snap:     g,
			rawScore: upd.Score,
			effScore: eff,
			reason:   upd.Reason,
		})
	}

	sort.Slice(cands, func(i, j int) bool {
		if cands[i].snap.TrendPinned != cands[j].snap.TrendPinned {
			return cands[i].snap.TrendPinned
		}
		if cands[i].effScore != cands[j].effScore {
			return cands[i].effScore > cands[j].effScore
		}
		return cands[i].snap.ID < cands[j].snap.ID
	})

	selected := make([]candidate, 0, maxBannerSlots)
	selectedIDs := map[int64]bool{}
	catCounts := map[string]int{}
	hostedCount := 0

	addCand := func(c candidate) {
		selected = append(selected, c)
		selectedIDs[c.snap.ID] = true
		if c.snap.CategorySlug != "" {
			catCounts[c.snap.CategorySlug]++
		}
		if c.snap.SourceType == "hosted" {
			hostedCount++
		}
	}

	// 1. Pinned games always come first
	for _, c := range cands {
		if len(selected) >= maxBannerSlots {
			break
		}
		if c.snap.TrendPinned {
			addCand(c)
		}
	}

	// 2. Reserve MinOriginalsInBanner slots for PlayDock hosted originals
	for _, c := range cands {
		if len(selected) >= maxBannerSlots || hostedCount >= settings.MinOriginalsInBanner {
			break
		}
		if selectedIDs[c.snap.ID] || c.snap.SourceType != "hosted" {
			continue
		}
		if c.snap.CategorySlug != "" && catCounts[c.snap.CategorySlug] >= settings.MaxPerCategoryInBanner {
			continue
		}
		addCand(c)
	}
	// If strict category cap prevented meeting MinOriginalsInBanner, relax category cap for originals
	for _, c := range cands {
		if len(selected) >= maxBannerSlots || hostedCount >= settings.MinOriginalsInBanner {
			break
		}
		if selectedIDs[c.snap.ID] || c.snap.SourceType != "hosted" {
			continue
		}
		addCand(c)
	}

	// 3. Fill remaining slots honoring MaxPerCategoryInBanner
	for _, c := range cands {
		if len(selected) >= maxBannerSlots {
			break
		}
		if selectedIDs[c.snap.ID] {
			continue
		}
		if c.snap.CategorySlug != "" && catCounts[c.snap.CategorySlug] >= settings.MaxPerCategoryInBanner {
			continue
		}
		addCand(c)
	}

	// 4. Fallback: relax category cap if fewer than 6 slots filled
	for _, c := range cands {
		if len(selected) >= maxBannerSlots {
			break
		}
		if selectedIDs[c.snap.ID] {
			continue
		}
		addCand(c)
	}

	picks := make([]models.TrendBannerPick, 0, len(selected))
	for idx, c := range selected {
		picks = append(picks, models.TrendBannerPick{
			Rank:         idx + 1,
			GameID:       c.snap.ID,
			Slug:         c.snap.Slug,
			Title:        c.snap.Title,
			TitleEn:      c.snap.TitleEn,
			CategorySlug: c.snap.CategorySlug,
			SourceType:   c.snap.SourceType,
			Pinned:       c.snap.TrendPinned,
			Score:        c.rawScore,
			Reason:       c.reason,
		})
	}
	return picks
}

func normalizeDescKey(desc string) string {
	return strings.ToLower(strings.Join(strings.Fields(strings.TrimSpace(desc)), " "))
}

func (e *Engine) discoverWebH5Games(
	ctx context.Context,
	settings models.TrendSettings,
	signals []models.TrendSignal,
	published []db.TrendGameSnapshot,
	archived []db.TrendGameSnapshot,
) []models.TrendDiscoveredItem {
	if settings.MaxDiscoverPerRun <= 0 || settings.AutoDiscoverMode == "off" {
		return nil
	}

	publishedCount, err := e.store.CountPublishedGames(ctx)
	if err != nil {
		return nil
	}
	targetStatus := "draft"
	if settings.AutoDiscoverMode == "publish" && publishedCount < settings.MaxPublishedCap {
		targetStatus = "published"
	}

	existingDescs := map[string]bool{}
	existingExtIDs := map[string]bool{}
	for _, g := range published {
		if dk := normalizeDescKey(g.DescriptionEn); dk != "" {
			existingDescs[dk] = true
		}
		if g.ExternalID != "" {
			existingExtIDs[g.ExternalID] = true
		}
	}
	for _, g := range archived {
		if g.ExternalID != "" {
			existingExtIDs[g.ExternalID] = true
		}
	}

	var gapTerms []models.TrendSignal
	for _, sig := range signals {
		if sig.Source == "seasonal" {
			continue
		}
		if !IsAdSenseSafeTerm(sig.Term) || len([]rune(sig.Term)) < 3 {
			continue
		}
		pubMatches := 0
		for _, g := range published {
			if matchSignalToSnapshot(sig.Term, g) >= 0.70 {
				pubMatches++
			}
		}
		if pubMatches < 2 {
			gapTerms = append(gapTerms, sig)
		}
		if len(gapTerms) >= 5 {
			break
		}
	}
	if len(gapTerms) == 0 {
		return nil
	}

	var discovered []models.TrendDiscoveredItem
	usedArchived := map[int64]bool{}

	// Tier 2: Check archived clean external H5 games first
	for _, sig := range gapTerms {
		if len(discovered) >= settings.MaxDiscoverPerRun {
			break
		}
		var best *db.TrendGameSnapshot
		bestWeight := 0.0
		for idx := range archived {
			cand := archived[idx]
			if usedArchived[cand.ID] {
				continue
			}
			w := matchSignalToSnapshot(sig.Term, cand)
			if w < 0.70 {
				continue
			}
			if !IsAdSenseSafeGame(cand.TitleEn, cand.Slug, cand.DescriptionEn, cand.TagsEn, cand.PlayURL) {
				continue
			}
			dk := normalizeDescKey(cand.DescriptionEn)
			if dk == "" || existingDescs[dk] {
				continue
			}
			if w > bestWeight {
				bestWeight = w
				best = &cand
			}
		}
		if best == nil {
			continue
		}
		if e.checker != nil {
			res := e.checker.CheckGame(ctx, best.SourceType, best.PlayURL)
			if res.Status != "ok" {
				continue
			}
		}
		effectiveTarget := targetStatus
		if effectiveTarget == "published" && publishedCount >= settings.MaxPublishedCap {
			effectiveTarget = "draft"
		}
		score := roundScore(sig.Score * sig.Velocity * bestWeight)
		reason := formatSignalReason(sig)
		updated, rErr := e.store.ReactivateArchivedGameForTrend(ctx, best.ID, effectiveTarget, score, reason)
		if rErr != nil || updated == nil {
			continue
		}
		usedArchived[best.ID] = true
		existingDescs[normalizeDescKey(best.DescriptionEn)] = true
		if effectiveTarget == "published" {
			publishedCount++
		}
		catSlug := best.CategorySlug
		if updated.CategorySlug != nil {
			catSlug = *updated.CategorySlug
		}
		action := "reactivated_draft"
		if effectiveTarget == "published" {
			action = "reactivated_published"
		}
		discovered = append(discovered, models.TrendDiscoveredItem{
			GameID:       updated.ID,
			Slug:         updated.Slug,
			Title:        updated.Title,
			CategorySlug: catSlug,
			Action:       action,
			MatchedTerm:  sig.Term,
			Source:       "archive",
		})
	}

	// Tier 3: Query official GameDistribution HTML5 catalog if slots remain
	if len(discovered) < settings.MaxDiscoverPerRun && e.gdClient != nil {
		gdCalls := 0
		for _, sig := range gapTerms {
			if len(discovered) >= settings.MaxDiscoverPerRun || gdCalls >= 3 {
				break
			}
			gdCalls++
			gdCat := mapTermToGDCategory(sig.Term)
			items, fErr := e.gdClient.FetchCatalog(ctx, gamedist.FetchParams{
				Category: gdCat,
				Amount:   48,
				Page:     1,
				Mobile:   "all",
			})
			if fErr != nil {
				continue
			}
			for _, item := range items {
				if len(discovered) >= settings.MaxDiscoverPerRun {
					break
				}
				if item.Md5 == "" || existingExtIDs[item.Md5] {
					continue
				}
				if !IsAdSenseSafeGame(item.Title, item.Title, item.Description, item.Tags, item.PlayURL) {
					continue
				}
				dk := normalizeDescKey(item.Description)
				if dk == "" || existingDescs[dk] {
					continue
				}
				pseudo := db.TrendGameSnapshot{
					Title:         item.Title,
					TitleEn:       item.Title,
					Slug:          strings.ToLower(item.Title),
					DescriptionEn: item.Description,
					TagsEn:        item.Tags,
					CategorySlug:  item.MappedCatSlug,
				}
				if matchSignalToSnapshot(sig.Term, pseudo) < 0.70 {
					continue
				}
				if e.checker != nil {
					res := e.checker.CheckGame(ctx, "external", item.PlayURL)
					if res.Status != "ok" {
						continue
					}
				}
				effectiveTarget := targetStatus
				if effectiveTarget == "published" && publishedCount >= settings.MaxPublishedCap {
					effectiveTarget = "draft"
				}
				score := roundScore(sig.Score * sig.Velocity * 0.85)
				reason := formatSignalReason(sig)
				created, iErr := e.store.InsertDiscoveredGDGame(ctx, item, effectiveTarget, score, reason)
				if iErr != nil || created == nil {
					continue
				}
				existingExtIDs[item.Md5] = true
				existingDescs[dk] = true
				if effectiveTarget == "published" {
					publishedCount++
				}
				catSlug := item.MappedCatSlug
				if created.CategorySlug != nil {
					catSlug = *created.CategorySlug
				}
				action := "imported_draft"
				if effectiveTarget == "published" {
					action = "imported_published"
				}
				discovered = append(discovered, models.TrendDiscoveredItem{
					GameID:       created.ID,
					Slug:         created.Slug,
					Title:        created.Title,
					CategorySlug: catSlug,
					Action:       action,
					MatchedTerm:  sig.Term,
					Source:       "gamedistribution",
				})
			}
		}
	}

	return discovered
}

func mapTermToGDCategory(term string) string {
	low := strings.ToLower(term)
	switch {
	case strings.Contains(low, "rac") || strings.Contains(low, "car") || strings.Contains(low, "moto") || strings.Contains(low, "drift"):
		return "Racing & Driving"
	case strings.Contains(low, "puzzle") || strings.Contains(low, "2048") || strings.Contains(low, "mahjong") || strings.Contains(low, "sudoku"):
		return "Puzzle"
	case strings.Contains(low, "card") || strings.Contains(low, "solitaire") || strings.Contains(low, "chess"):
		return "Cards"
	case strings.Contains(low, "soccer") || strings.Contains(low, "football") || strings.Contains(low, "basketball") || strings.Contains(low, "tennis") || strings.Contains(low, "golf") || strings.Contains(low, "pool"):
		return "Sports"
	case strings.Contains(low, "idle") || strings.Contains(low, "tycoon"):
		return "Simulation"
	case strings.Contains(low, ".io") || strings.Contains(low, "io"):
		return "Battle"
	case strings.Contains(low, "christmas") || strings.Contains(low, "winter") || strings.Contains(low, "santa"):
		return "Casual"
	default:
		return "All"
	}
}
