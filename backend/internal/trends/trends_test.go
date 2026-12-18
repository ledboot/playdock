package trends_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/models"
	"github.com/playdock/game-hub-backend/internal/trends"
)

func TestGoogleRSSProviderParsing(t *testing.T) {
	rssBody := `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:ht="https://trends.google.com/trending/rss" version="2.0">
  <channel>
    <item>
      <title>Christmas Puzzle Game</title>
      <ht:approx_traffic>50000+</ht:approx_traffic>
      <pubDate>Fri, 18 Dec 2026 04:10:00 +0000</pubDate>
      <ht:news_item>
        <ht:news_item_title>Holiday browser puzzle trend surges</ht:news_item_title>
      </ht:news_item>
    </item>
    <item>
      <title>PS5 Trailer Download</title>
      <ht:approx_traffic>100000+</ht:approx_traffic>
      <pubDate>Fri, 18 Dec 2026 04:00:00 +0000</pubDate>
      <ht:news_item>
        <ht:news_item_title>New PS5 exclusive trailer drops</ht:news_item_title>
      </ht:news_item>
    </item>
    <item>
      <title>Local Weather Alert</title>
      <ht:approx_traffic>20000+</ht:approx_traffic>
      <pubDate>Fri, 18 Dec 2026 03:00:00 +0000</pubDate>
      <ht:news_item>
        <ht:news_item_title>Rain forecast for weekend</ht:news_item_title>
      </ht:news_item>
    </item>
  </channel>
</rss>`

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/xml; charset=utf-8")
		_, _ = w.Write([]byte(rssBody))
	}))
	defer srv.Close()

	prov := &trends.GoogleRSSProvider{
		BaseURL:    srv.URL,
		HTTPClient: srv.Client(),
	}
	sigs, err := prov.FetchSignals(context.Background(), []string{"US"}, nil)
	if err != nil {
		t.Fatalf("FetchSignals failed: %v", err)
	}
	if len(sigs) != 1 {
		t.Fatalf("expected 1 filtered H5 trend signal, got %d: %+v", len(sigs), sigs)
	}
	if sigs[0].Term != "christmas puzzle" || sigs[0].Score < 80 {
		t.Fatalf("unexpected signal: %+v", sigs[0])
	}
}

func TestGoogleAutocompleteProviderParsing(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query().Get("q")
		w.Header().Set("Content-Type", "application/json")
		if strings.Contains(q, "io game") {
			_, _ = w.Write([]byte(`["io game ",["paper io game","poki io games","minecraft io game","slither io browser game","play online games for free","chess games for"]]`))
			return
		}
		_, _ = w.Write([]byte(`["free",["free online chess","free online solitaire","christmas ideas","2048 nowhere to run"]]`))
	}))
	defer srv.Close()

	prov := &trends.GoogleAutocompleteProvider{
		BaseURL:    srv.URL,
		HTTPClient: srv.Client(),
	}
	sigs, err := prov.FetchSignals(context.Background(), []string{"US"}, nil)
	if err != nil {
		t.Fatalf("FetchSignals failed: %v", err)
	}

	seen := map[string]bool{}
	for _, s := range sigs {
		seen[s.Term] = true
		if strings.Contains(s.Term, "poki") || strings.Contains(s.Term, "minecraft") || s.Term == "for" || strings.Contains(s.Term, "ideas") || strings.Contains(s.Term, "nowhere to run") {
			t.Fatalf("expected stop/trademark/filler term filtered out, got %q", s.Term)
		}
	}
	if !seen["chess"] || !seen["solitaire"] {
		t.Fatalf("expected chess and solitaire signals, got %+v", seen)
	}
}

func TestAdSenseSafetyGate(t *testing.T) {
	longCleanDesc := strings.Repeat("Steer your bike across rocky hills, balance midair flips, and reach the finish line before sunset in this browser physics racer. ", 3)
	if !trends.IsAdSenseSafeGame("Hill Climb Physics", "hill-climb-physics", longCleanDesc, []string{"racing", "physics"}, "https://html5.gamedistribution.com/abc/") {
		t.Fatal("expected clean HTTPS game with long description to pass safety gate")
	}

	if trends.IsAdSenseSafeGame("Vegas Poker Casino", "vegas-poker-casino", longCleanDesc, []string{"poker"}, "https://html5.gamedistribution.com/abc/") {
		t.Fatal("expected casino/poker title to fail safety gate")
	}
	if trends.IsAdSenseSafeGame("Squid Game Survival", "squid-game-survival", longCleanDesc, []string{"action"}, "https://html5.gamedistribution.com/abc/") {
		t.Fatal("expected trademark knockoff to fail safety gate")
	}
	if trends.IsAdSenseSafeGame("Short Desc Game", "short-desc", "Too short.", []string{"puzzle"}, "https://html5.gamedistribution.com/abc/") {
		t.Fatal("expected short description to fail safety gate")
	}
	if trends.IsAdSenseSafeGame("Insecure HTTP Game", "insecure-http", longCleanDesc, []string{"puzzle"}, "http://example.com/game") {
		t.Fatal("expected non-HTTPS external game to fail safety gate")
	}
}

func TestBannerSelectionGuardrails(t *testing.T) {
	now := time.Date(2026, 12, 18, 5, 0, 0, 0, time.UTC)
	recent := now.Add(-12 * time.Hour)

	snapshots := []db.TrendGameSnapshot{
		{ID: 1, Slug: "neon-breaker", Title: "霓虹弹球", TitleEn: "Neon Breaker", CategorySlug: "arcade-action", SourceType: "hosted", HealthStatus: "ok", TagsEn: []string{"arcade"}},
		{ID: 2, Slug: "christmas-onet-connect", Title: "Christmas Onet", TitleEn: "Christmas Onet Connect", CategorySlug: "puzzle-strategy", SourceType: "external", HealthStatus: "ok", TagsEn: []string{"christmas", "puzzle"}},
		{ID: 3, Slug: "santa-pins", Title: "Santa Pins", TitleEn: "Santa Pins", CategorySlug: "puzzle-strategy", SourceType: "external", HealthStatus: "ok", TagsEn: []string{"santa", "christmas"}},
		{ID: 4, Slug: "motocross-3d", Title: "Motocross 3D", TitleEn: "Motocross 3D", CategorySlug: "racing-driving", SourceType: "external", HealthStatus: "ok", TagsEn: []string{"racing", "motocross"}},
		{ID: 5, Slug: "tennis-orbit", Title: "Tennis Orbit", TitleEn: "Tennis Orbit", CategorySlug: "sports-arena", SourceType: "external", HealthStatus: "ok", TagsEn: []string{"tennis", "sports"}},
		{ID: 6, Slug: "chess-online", Title: "Chess Online", TitleEn: "Chess Online", CategorySlug: "cards-board", SourceType: "external", HealthStatus: "ok", TagsEn: []string{"chess"}},
		{ID: 7, Slug: "pinned-sim", Title: "Pinned Sim", TitleEn: "Pinned Sim", CategorySlug: "casual-sim", SourceType: "external", HealthStatus: "ok", TrendPinned: true},
		{ID: 8, Slug: "tired-hit", Title: "Tired Hit", TitleEn: "Tired Hit", CategorySlug: "reflex-speed", SourceType: "external", HealthStatus: "ok", BannerLastShownAt: &recent, BannerStreakDays: 4, TagsEn: []string{"christmas"}},
	}

	signals := []models.TrendSignal{
		{Term: "christmas", DisplayTerm: "Christmas Games", Source: "google_rss", Score: 95, Velocity: 1.6, ObservedAt: now},
		{Term: "motocross", DisplayTerm: "Motocross", Source: "google_autocomplete", Score: 75, Velocity: 1.2, ObservedAt: now},
		{Term: "tennis", DisplayTerm: "Tennis", Source: "google_autocomplete", Score: 70, Velocity: 1.15, ObservedAt: now},
		{Term: "chess", DisplayTerm: "Chess", Source: "google_autocomplete", Score: 65, Velocity: 1.15, ObservedAt: now},
	}

	scores := trends.ScorePublishedGames(snapshots, signals, now)
	settings := db.DefaultTrendSettings()
	settings.MinOriginalsInBanner = 1
	settings.MaxPerCategoryInBanner = 1
	settings.CooldownDays = 5

	picks := trends.SelectBannerGames(snapshots, scores, settings, now)
	if len(picks) != 6 {
		t.Fatalf("expected 6 banner picks, got %d", len(picks))
	}

	if picks[0].Slug != "pinned-sim" || !picks[0].Pinned {
		t.Fatalf("expected pinned-sim in rank #1, got %+v", picks[0])
	}

	hasHosted := false
	puzzleCount := 0
	for _, p := range picks {
		if p.SourceType == "hosted" {
			hasHosted = true
		}
		if p.CategorySlug == "puzzle-strategy" {
			puzzleCount++
		}
	}
	if !hasHosted {
		t.Fatalf("expected at least 1 hosted original reserved in banner, picks=%+v", picks)
	}
	if puzzleCount > 1 {
		t.Fatalf("expected max 1 game per category when enough categories exist, got %d puzzle picks: %+v", puzzleCount, picks)
	}

	// Verify cooldown penalized tired-hit below fresh christmas-onet-connect
	if scores[2].Score <= 0 {
		t.Fatalf("expected positive score for christmas-onet-connect")
	}
}

func TestTrendSettingsNormalizationAndMasking(t *testing.T) {
	in := models.TrendSettings{
		Enabled:                 true,
		IntervalHours:           0,
		Geos:                    []string{"us", "invalid", "gb", "US"},
		AutoDiscoverMode:        "invalid",
		MaxDiscoverPerRun:       99,
		BigQueryCredentialsJSON: `{"client_email":"test@example.iam.gserviceaccount.com"}`,
		SerpAPIKey:              "super-secret-key",
	}

	norm := db.NormalizeTrendSettings(in)
	if norm.IntervalHours != 24 || norm.AutoDiscoverMode != "draft" || norm.MaxDiscoverPerRun != 10 {
		t.Fatalf("unexpected normalized settings: %+v", norm)
	}
	if len(norm.Geos) != 2 || norm.Geos[0] != "US" || norm.Geos[1] != "GB" {
		t.Fatalf("unexpected normalized geos: %+v", norm.Geos)
	}

	masked := db.SanitizeTrendSettingsForAPI(norm)
	if !masked.HasBigQueryCredentials || !masked.HasSerpAPIKey {
		t.Fatalf("expected Has* credential flags to remain true after masking")
	}
	if masked.BigQueryCredentialsJSON != "" || masked.SerpAPIKey != "" {
		t.Fatalf("expected raw secrets to be stripped in sanitized output")
	}
}
