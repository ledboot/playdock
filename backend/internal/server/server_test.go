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
	"github.com/playdock/game-hub-backend/internal/healthcheck"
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
