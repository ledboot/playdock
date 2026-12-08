package server_test

import (
	"archive/zip"
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/playdock/game-hub-backend/internal/auth"
	"github.com/playdock/game-hub-backend/internal/config"
	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/healthcheck"
	"github.com/playdock/game-hub-backend/internal/models"
	"github.com/playdock/game-hub-backend/internal/server"
	"github.com/playdock/game-hub-backend/internal/uploads"
)

func buildTestZip(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatalf("create zip entry: %v", err)
		}
		if _, err := w.Write([]byte(content)); err != nil {
			t.Fatalf("write zip entry: %v", err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("close zip: %v", err)
	}
	return buf.Bytes()
}

func TestAuthTokenAndPasswordRoundTrip(t *testing.T) {
	hash, err := auth.HashPassword("s3cr3t!")
	if err != nil {
		t.Fatalf("hash password: %v", err)
	}
	if !auth.VerifyPassword("s3cr3t!", hash) {
		t.Fatal("expected valid password verification")
	}
	if auth.VerifyPassword("wrong", hash) {
		t.Fatal("expected invalid password rejection")
	}

	tok, err := auth.CreateToken("admin", "unit-test-secret")
	if err != nil {
		t.Fatalf("create token: %v", err)
	}
	sess, ok := auth.VerifyToken(tok, "unit-test-secret")
	if !ok || sess.Username != "admin" {
		t.Fatalf("expected valid token for admin, got ok=%v", ok)
	}
	if _, ok := auth.VerifyToken(tok, "different-secret"); ok {
		t.Fatal("expected tampered secret rejection")
	}
}

func TestExtractBundleAndSandboxIsolation(t *testing.T) {
	tmp := t.TempDir()
	uploadedGames := filepath.Join(tmp, "uploads", "games")

	// Valid nested ZIP + precompressed Unity wasm.br asset
	zipBytes := buildTestZip(t, map[string]string{
		"demo-game/index.html":    "<!doctype html><html><body>Demo OK</body></html>",
		"demo-game/build.wasm.br": "fake-brotli-wasm",
	})
	res, err := uploads.ExtractGameBundle(zipBytes, "demo-game.zip", uploadedGames, "demo-game", "http://localhost:8091")
	if err != nil {
		t.Fatalf("extract valid zip failed: %v", err)
	}
	if res.EntryFile != "index.html" || res.FileCount != 2 {
		t.Fatalf("unexpected bundle result: %+v", res)
	}
	if !strings.HasPrefix(res.SandboxURL, "http://localhost:8091/hosted-games/") {
		t.Fatalf("expected isolated sandbox URL, got %s", res.SandboxURL)
	}

	// Serve via isolated sandbox handler
	cfg := config.Config{
		UploadedGamesDir: uploadedGames,
		BuiltinAssetsDir: filepath.Join(tmp, "assets"),
	}
	sandbox := server.NewSandboxHandler(cfg)

	req := httptest.NewRequest(http.MethodGet, res.PlayURL, nil)
	rec := httptest.NewRecorder()
	sandbox.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "Demo OK") {
		t.Fatalf("sandbox failed serving html: code=%d body=%s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal("missing nosniff header on sandbox response")
	}
	if !strings.Contains(rec.Header().Get("Cache-Control"), "max-age=3600") {
		t.Fatalf("unexpected Cache-Control header on sandbox response: %q", rec.Header().Get("Cache-Control"))
	}

	// Verify Unity .wasm.br headers
	brURL := strings.Replace(res.PlayURL, "index.html", "build.wasm.br", 1)
	brReq := httptest.NewRequest(http.MethodGet, brURL, nil)
	brRec := httptest.NewRecorder()
	sandbox.ServeHTTP(brRec, brReq)
	if brRec.Code != http.StatusOK || brRec.Header().Get("Content-Encoding") != "br" || brRec.Header().Get("Content-Type") != "application/wasm" {
		t.Fatalf("unexpected .wasm.br headers: code=%d encoding=%s ct=%s",
			brRec.Code, brRec.Header().Get("Content-Encoding"), brRec.Header().Get("Content-Type"))
	}

	// Reject malicious executable inside ZIP
	badZip := buildTestZip(t, map[string]string{
		"index.html": "<html></html>",
		"evil.sh":    "#!/bin/sh",
	})
	if _, err := uploads.ExtractGameBundle(badZip, "evil.zip", uploadedGames, "evil", "http://localhost:8091"); err == nil {
		t.Fatal("expected blocked extension error for .sh file")
	}

	// Cleanup
	uploads.DeleteHostedBundleIfOwned(&res.BundleDir, uploadedGames)
	if _, err := os.Stat(filepath.Join(uploadedGames, res.BundleDir)); !os.IsNotExist(err) {
		t.Fatal("expected extracted directory to be removed after cleanup")
	}
}

func TestExternalLinkAndIframeEmbedChecker(t *testing.T) {
	okServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("<html>Playable</html>"))
	}))
	defer okServer.Close()

	blockedServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		w.WriteHeader(http.StatusOK)
	}))
	defer blockedServer.Close()

	cspBlockedServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'")
		w.WriteHeader(http.StatusOK)
	}))
	defer cspBlockedServer.Close()

	checker := healthcheck.NewChecker(t.TempDir(), t.TempDir())
	ctx := context.Background()

	if r := checker.CheckGame(ctx, "external", okServer.URL); r.Status != "ok" {
		t.Fatalf("expected ok, got %+v", r)
	}
	if r := checker.CheckGame(ctx, "external", blockedServer.URL); r.Status != "blocked" {
		t.Fatalf("expected blocked for X-Frame-Options, got %+v", r)
	}
	if r := checker.CheckGame(ctx, "external", cspBlockedServer.URL); r.Status != "blocked" {
		t.Fatalf("expected blocked for CSP frame-ancestors, got %+v", r)
	}
}

func TestSiteSettingsNormalizationAndAdsTxt(t *testing.T) {
	cfg := config.Config{
		DefaultContactEmail: "ops@playdock.top",
	}

	norm, err := db.NormalizeSiteSettings(models.SiteSettings{
		GscVerificationCode:  `<meta name="google-site-verification" content="AbCdEfGhIjKlMnOpQrStUvWxYz123456" />`,
		BingVerificationCode: `<meta name="msvalidate.01" content="1234567890ABCDEF1234567890ABCDEF">`,
		GscHtmlFileName:      `/google1234abcd5678ef.html`,
		AdsenseClientId:      `pub-1234567890123456`,
		AdsenseEnabled:       true,
		AdsenseAutoAds:       true,
		AdsenseSlotHomeTop:   `9876543210`,
		GtmContainerId:       `gtm-k9x2abcd`,
		AdsTxtCustomLines:    "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\nexample.com, 42, RESELLER",
	}, cfg)
	if err != nil {
		t.Fatalf("unexpected normalization error: %v", err)
	}

	if norm.GscVerificationCode != "AbCdEfGhIjKlMnOpQrStUvWxYz123456" {
		t.Fatalf("expected extracted GSC token, got %q", norm.GscVerificationCode)
	}
	if norm.BingVerificationCode != "1234567890ABCDEF1234567890ABCDEF" {
		t.Fatalf("expected extracted Bing token, got %q", norm.BingVerificationCode)
	}
	if norm.GscHtmlFileName != "google1234abcd5678ef.html" || norm.GscHtmlFileContent != "google-site-verification: google1234abcd5678ef.html" {
		t.Fatalf("unexpected GSC HTML file normalization: %+v", norm)
	}
	if norm.AdsenseClientId != "ca-pub-1234567890123456" {
		t.Fatalf("expected ca- prefix normalization, got %q", norm.AdsenseClientId)
	}
	if norm.GtmContainerId != "GTM-K9X2ABCD" {
		t.Fatalf("expected uppercased GTM container ID, got %q", norm.GtmContainerId)
	}

	snipNorm, err := db.NormalizeSiteSettings(models.SiteSettings{
		GtmContainerId: `<script>(function(w,d,s,l,i){w[l]=w[l]||[];})(window,document,'script','dataLayer','GTM-SNIP1234');</script>`,
	}, cfg)
	if err != nil {
		t.Fatalf("unexpected snippet normalization error: %v", err)
	}
	if snipNorm.GtmContainerId != "GTM-SNIP1234" {
		t.Fatalf("expected extracted GTM ID from snippet, got %q", snipNorm.GtmContainerId)
	}

	if _, err := db.NormalizeSiteSettings(models.SiteSettings{
		GtmContainerId: "G-ABC123DEF4",
	}, cfg); err == nil {
		t.Fatal("expected rejection for standalone GA4 ID in GTM container field")
	}
	if len(norm.IndexNowKey) != 32 {
		t.Fatalf("expected generated 32-char IndexNow key, got %q", norm.IndexNowKey)
	}
	if norm.ContactEmail != "ops@playdock.top" {
		t.Fatalf("expected fallback contact email, got %q", norm.ContactEmail)
	}

	adsTxt := db.BuildAdsTxt(norm)
	lines := strings.Split(strings.TrimSpace(adsTxt), "\n")
	if len(lines) != 2 {
		t.Fatalf("expected deduplicated 2 ads.txt lines, got %d: %q", len(lines), adsTxt)
	}
	if lines[0] != "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0" {
		t.Fatalf("unexpected primary ads.txt line: %q", lines[0])
	}

	if _, err := db.NormalizeSiteSettings(models.SiteSettings{
		AdsenseClientId: "ca-pub-invalid",
	}, cfg); err == nil {
		t.Fatal("expected error for invalid AdSense publisher ID")
	}
}

func TestValidateAdminPathAndSecurityRules(t *testing.T) {
	validCases := []struct {
		input string
		want  string
	}{
		{"2891a0ca", "2891a0ca"},
		{"/2891a0ca/", "2891a0ca"},
		{"ops-deck_9f3a", "ops-deck_9f3a"},
	}
	for _, tc := range validCases {
		got, err := db.ValidateAdminPath(tc.input)
		if err != nil {
			t.Fatalf("expected valid path for %q, got error: %v", tc.input, err)
		}
		if got != tc.want {
			t.Fatalf("expected %q, got %q", tc.want, got)
		}
	}

	invalidCases := []string{
		"",
		"admin",
		"/ADMIN/",
		"wp-admin",
		"login",
		"games",
		"zh",
		"abc12",
		"has/slash",
		"dot.html",
	}
	for _, raw := range invalidCases {
		if _, err := db.ValidateAdminPath(raw); err == nil {
			t.Fatalf("expected rejection for invalid or reserved admin path %q", raw)
		}
	}

	// Ensure ads.txt comment does not disclose /admin
	adsTxt := db.BuildAdsTxt(models.SiteSettings{})
	if strings.Contains(adsTxt, "/admin") {
		t.Fatalf("expected ads.txt fallback not to mention /admin, got %q", adsTxt)
	}
}

func TestIsAutomatedBotUserAgent(t *testing.T) {
	bots := []string{
		"",
		"   ",
		"Mozilla/5.0",
		"node",
		"Cloudflare-AI-Search-External (https://developers.cloudflare.com/ai-search; ai-search@cloudflare.com)",
		"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/152.0.0.0 Safari/537.36",
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_7_3) AppleWebKit/537.36 (KHTML, like Gecko, GoogleAdSenseInfeed) Chrome/41.0.2272.118 Safari/537.36",
		"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
		"curl/8.7.1",
	}
	for _, ua := range bots {
		if !server.IsAutomatedBotUserAgent(ua) {
			t.Fatalf("expected bot classification for %q", ua)
		}
	}

	humans := []string{
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
		"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
		"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
		"Mozilla/5.0 (X11; Linux x86_64; RobotBrowser/1.0) AppleWebKit/537.36",
	}
	for _, ua := range humans {
		if server.IsAutomatedBotUserAgent(ua) {
			t.Fatalf("unexpected bot classification for genuine browser %q", ua)
		}
	}
}
