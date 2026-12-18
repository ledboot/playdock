package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"github.com/playdock/game-hub-backend/internal/config"
	"github.com/playdock/game-hub-backend/internal/db"
	"github.com/playdock/game-hub-backend/internal/server"
)

func main() {
	cfg := config.Load()
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	store, err := db.Connect(ctx, cfg)
	if err != nil {
		log.Fatalf("[playdock] database init failed: %v", err)
	}
	defer store.Close()

	api := server.NewAPI(cfg, store)
	api.StartBackgroundWorkers(ctx)
	apiServer := &http.Server{
		Addr:              ":" + cfg.APIPort,
		Handler:           api.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	sandboxServer := &http.Server{
		Addr:              ":" + cfg.SandboxPort,
		Handler:           server.NewSandboxHandler(cfg),
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 2)

	go func() {
		log.Printf("[PlayDock API] listening on :%s (Postgres connected)", cfg.APIPort)
		if sec, secErr := store.GetAdminSecuritySettings(ctx); secErr == nil && sec.AdminPath != "" {
			log.Printf("[PlayDock Admin] console entry path -> /%s", sec.AdminPath)
		}
		if err := apiServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	go func() {
		log.Printf("[PlayDock Sandbox] isolated game origin listening on :%s (public=%s)", cfg.SandboxPort, cfg.SandboxPublicURL)
		if err := sandboxServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	select {
	case <-ctx.Done():
		log.Println("[PlayDock] shutting down servers...")
	case err := <-errCh:
		log.Printf("[PlayDock] server error: %v", err)
	}

	shutCtx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	_ = apiServer.Shutdown(shutCtx)
	_ = sandboxServer.Shutdown(shutCtx)
}
