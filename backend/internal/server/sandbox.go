package server

import (
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/playdock/game-hub-backend/internal/config"
)

// NewSandboxHandler serves ONLY static HTML5 game files on a dedicated cross-origin port (:8091).
// Keeping hosted games on a separate origin ensures untrusted game scripts cannot access
// the main portal's cookies, admin session, or DOM.
func NewSandboxHandler(cfg config.Config) http.Handler {
	mux := http.NewServeMux()
	builtinGamesDir := filepath.Join(cfg.BuiltinAssetsDir, "hosted-games")

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{
			"status": "ok",
			"role":   "isolated-game-sandbox",
		})
	})

	mux.HandleFunc("GET /hosted-games/{path...}", func(w http.ResponseWriter, r *http.Request) {
		rawRel := r.PathValue("path")
		cleanRel := filepath.Clean("/" + rawRel)
		cleanRel = strings.TrimPrefix(cleanRel, "/")
		if cleanRel == "" || cleanRel == "." || strings.Contains(cleanRel, "..") {
			http.NotFound(w, r)
			return
		}

		filePath := resolveGameFile(cfg.UploadedGamesDir, builtinGamesDir, cleanRel)
		if filePath == "" {
			http.NotFound(w, r)
			return
		}

		// Strict isolation headers
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cross-Origin-Resource-Policy", "cross-origin")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400")

		// Support Unity WebGL / Godot pre-compressed assets (.br / .gz)
		lower := strings.ToLower(filePath)
		if strings.HasSuffix(lower, ".br") {
			w.Header().Set("Content-Encoding", "br")
			setInnerMime(w, strings.TrimSuffix(filePath, ".br"))
		} else if strings.HasSuffix(lower, ".gz") {
			w.Header().Set("Content-Encoding", "gzip")
			setInnerMime(w, strings.TrimSuffix(filePath, ".gz"))
		} else if strings.HasSuffix(lower, ".wasm") {
			w.Header().Set("Content-Type", "application/wasm")
		}

		f, err := os.Open(filePath)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer func() { _ = f.Close() }()
		st, err := f.Stat()
		if err != nil || st.IsDir() {
			http.NotFound(w, r)
			return
		}
		http.ServeContent(w, r, st.Name(), st.ModTime(), f)
	})

	return mux
}

func setInnerMime(w http.ResponseWriter, innerPath string) {
	ext := strings.ToLower(filepath.Ext(innerPath))
	switch ext {
	case ".wasm":
		w.Header().Set("Content-Type", "application/wasm")
	case ".js", ".mjs":
		w.Header().Set("Content-Type", "application/javascript; charset=utf-8")
	case ".data", ".bin":
		w.Header().Set("Content-Type", "application/octet-stream")
	default:
		if mt := mime.TypeByExtension(ext); mt != "" {
			w.Header().Set("Content-Type", mt)
		}
	}
}

func resolveGameFile(uploadedRoot, builtinRoot, rel string) string {
	for _, root := range []string{uploadedRoot, builtinRoot} {
		candidate := filepath.Join(root, filepath.FromSlash(rel))
		absRoot, err1 := filepath.Abs(root)
		absCand, err2 := filepath.Abs(candidate)
		if err1 != nil || err2 != nil {
			continue
		}
		if absCand != absRoot && !strings.HasPrefix(absCand, absRoot+string(os.PathSeparator)) {
			continue
		}
		st, err := os.Stat(absCand)
		if err != nil {
			continue
		}
		if st.IsDir() {
			indexFile := filepath.Join(absCand, "index.html")
			if ist, err := os.Stat(indexFile); err == nil && !ist.IsDir() {
				return indexFile
			}
			continue
		}
		return absCand
	}
	return ""
}
