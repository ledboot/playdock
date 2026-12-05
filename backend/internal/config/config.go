package config

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type Config struct {
	APIPort                 string
	SandboxPort             string
	SandboxPublicURL        string
	SitePublicURL           string
	DefaultGscVerification  string
	DefaultBingVerification string
	DefaultAdsenseClientID  string
	DefaultGaMeasurementID  string
	DefaultContactEmail     string
	DefaultAdminInitialPath string
	DatabaseURL             string
	DataDir                 string
	BuiltinAssetsDir        string
	UploadedGamesDir        string
	UploadedCoversDir       string
	AdminUsername           string
	AdminPassword           string
	SessionSecret           string
	AllowedOrigins          []string
	MaxGameBundleMB         int64
	MaxCoverImageMB         int64
	IsProduction            bool
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envInt64(key string, fallback int64) int64 {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil && n > 0 {
			return n
		}
	}
	return fallback
}

func Load() Config {
	dataDir := envOr("DATA_DIR", "./data")
	builtinDir := envOr("BUILTIN_ASSETS_DIR", "../assets")
	originsRaw := envOr("ALLOWED_ORIGINS", "http://localhost:3100,http://127.0.0.1:3100,http://localhost:3000")
	var origins []string
	for _, item := range strings.Split(originsRaw, ",") {
		if trimmed := strings.TrimSpace(item); trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	sandboxPort := envOr("SANDBOX_PORT", "8091")
	sandboxPublicURL := strings.TrimRight(envOr("SANDBOX_PUBLIC_URL", "http://localhost:"+sandboxPort), "/")
	sitePublicURL := strings.TrimRight(envOr("SITE_PUBLIC_URL", envOr("NEXT_PUBLIC_SITE_URL", "https://playdock.top")), "/")

	return Config{
		APIPort:                 envOr("API_PORT", "8090"),
		SandboxPort:             sandboxPort,
		SandboxPublicURL:        sandboxPublicURL,
		SitePublicURL:           sitePublicURL,
		DefaultGscVerification:  strings.TrimSpace(os.Getenv("GOOGLE_SITE_VERIFICATION")),
		DefaultBingVerification: strings.TrimSpace(os.Getenv("BING_SITE_VERIFICATION")),
		DefaultAdsenseClientID:  strings.TrimSpace(os.Getenv("ADSENSE_CLIENT_ID")),
		DefaultGaMeasurementID:  strings.TrimSpace(os.Getenv("GA_MEASUREMENT_ID")),
		DefaultContactEmail:     envOr("CONTACT_EMAIL", "support@playdock.top"),
		DefaultAdminInitialPath: strings.Trim(strings.TrimSpace(os.Getenv("ADMIN_INITIAL_PATH")), "/"),
		DatabaseURL:             envOr("DATABASE_URL", "postgres://playdock:playdock_secret_2026@localhost:5433/playdock?sslmode=disable"),
		DataDir:                 dataDir,
		BuiltinAssetsDir:        builtinDir,
		UploadedGamesDir:        filepath.Join(dataDir, "uploads", "games"),
		UploadedCoversDir:       filepath.Join(dataDir, "uploads", "covers"),
		AdminUsername:           envOr("ADMIN_USERNAME", "admin"),
		AdminPassword:           envOr("ADMIN_PASSWORD", "admin123"),
		SessionSecret:           envOr("SESSION_SECRET", "playdock-dev-session-secret-change-in-production"),
		AllowedOrigins:          origins,
		MaxGameBundleMB:         envInt64("MAX_GAME_BUNDLE_MB", 50),
		MaxCoverImageMB:         envInt64("MAX_COVER_IMAGE_MB", 8),
		IsProduction:            strings.EqualFold(os.Getenv("APP_ENV"), "production"),
	}
}
