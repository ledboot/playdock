package trends

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/playdock/game-hub-backend/internal/models"
)

const (
	DefaultGoogleRSSURL          = "https://trends.google.com/trending/rss"
	DefaultGoogleAutocompleteURL = "https://suggestqueries.google.com/complete/search"
)

var gamingContextLexicon = []string{
	"game", "games", "gaming", "puzzle", "chess", "solitaire", "mahjong",
	"christmas", "santa", "xmas", "winter", "halloween", "soccer", "football",
	"basketball", "tennis", "volleyball", "racing", "motocross", "drift", "car",
	"snake", "2048", "arcade", "sudoku", "golf", "pool", "billiard", "word",
	"math", "clicker", "idle", ".io", "io game", "tower defense", "card",
	"board", "tank", "space", "escape", "parking", "stunt", "olympic",
	"world cup", "championship", "browser", "html5", "tycoon", "merge",
}

type GoogleRSSProvider struct {
	BaseURL    string
	HTTPClient *http.Client
}

func NewGoogleRSSProvider() *GoogleRSSProvider {
	return &GoogleRSSProvider{
		BaseURL:    DefaultGoogleRSSURL,
		HTTPClient: &http.Client{Timeout: 12 * time.Second},
	}
}

func (p *GoogleRSSProvider) Name() string {
	return "google_rss"
}

type rssFeed struct {
	Channel struct {
		Items []rssItem `xml:"item"`
	} `xml:"channel"`
}

type rssItem struct {
	Title         string        `xml:"title"`
	ApproxTraffic string        `xml:"approx_traffic"`
	PubDate       string        `xml:"pubDate"`
	NewsItems     []rssNewsItem `xml:"news_item"`
}

type rssNewsItem struct {
	Title   string `xml:"news_item_title"`
	Snippet string `xml:"news_item_snippet"`
}

func (p *GoogleRSSProvider) FetchSignals(ctx context.Context, geos []string, _ []string) ([]models.TrendSignal, error) {
	baseURL := strings.TrimSpace(p.BaseURL)
	if baseURL == "" {
		baseURL = DefaultGoogleRSSURL
	}
	client := p.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 12 * time.Second}
	}
	if len(geos) == 0 {
		geos = []string{"US"}
	}

	var out []models.TrendSignal
	var lastErr error
	successCount := 0

	for i, geo := range geos {
		if i >= 3 {
			break
		}
		reqURL := fmt.Sprintf("%s?geo=%s", baseURL, url.QueryEscape(geo))
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
		if err != nil {
			lastErr = err
			continue
		}
		req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; PlayDockTrends/1.0)")
		req.Header.Set("Accept", "application/rss+xml, application/xml, text/xml")

		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		body, readErr := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			lastErr = fmt.Errorf("google rss (%s) returned HTTP %d", geo, resp.StatusCode)
			continue
		}
		if readErr != nil {
			lastErr = readErr
			continue
		}

		var feed rssFeed
		if err := xml.Unmarshal(body, &feed); err != nil {
			lastErr = fmt.Errorf("parse google rss (%s): %w", geo, err)
			continue
		}
		successCount++

		now := time.Now().UTC()
		for _, item := range feed.Channel.Items {
			rawTitle := strings.TrimSpace(item.Title)
			if rawTitle == "" || !IsAdSenseSafeTerm(rawTitle) {
				continue
			}

			var contextParts []string
			contextParts = append(contextParts, rawTitle)
			for _, ni := range item.NewsItems {
				if strings.TrimSpace(ni.Title) != "" {
					contextParts = append(contextParts, ni.Title)
				}
			}
			contextText := strings.ToLower(strings.Join(contextParts, " "))
			if IsNonWebPlatformTerm(contextText) {
				continue
			}
			if !hasGamingOrSeasonalContext(contextText) {
				continue
			}

			cleaned := StripGameQueryFiller(rawTitle)
			if len([]rune(cleaned)) < 3 {
				cleaned = strings.ToLower(rawTitle)
			}

			observed := now
			if item.PubDate != "" {
				if parsed, err := time.Parse(time.RFC1123Z, strings.TrimSpace(item.PubDate)); err == nil {
					observed = parsed.UTC()
				}
			}

			out = append(out, models.TrendSignal{
				Term:        cleaned,
				DisplayTerm: rawTitle,
				Source:      p.Name(),
				Score:       parseApproxTrafficScore(item.ApproxTraffic),
				Velocity:    1.6,
				Traffic:     strings.TrimSpace(item.ApproxTraffic),
				Geo:         geo,
				ObservedAt:  observed,
			})
		}
	}

	if successCount == 0 && lastErr != nil {
		return nil, lastErr
	}
	return out, nil
}

func hasGamingOrSeasonalContext(lowerText string) bool {
	for _, kw := range gamingContextLexicon {
		if strings.Contains(lowerText, kw) {
			return true
		}
	}
	return false
}

func parseApproxTrafficScore(raw string) float64 {
	cleaned := strings.TrimSpace(raw)
	cleaned = strings.TrimSuffix(cleaned, "+")
	cleaned = strings.ReplaceAll(cleaned, ",", "")
	val, err := strconv.Atoi(cleaned)
	if err != nil || val <= 0 {
		return 45
	}
	switch {
	case val >= 200000:
		return 100
	case val >= 100000:
		return 95
	case val >= 50000:
		return 88
	case val >= 10000:
		return 78
	case val >= 5000:
		return 70
	case val >= 2000:
		return 62
	case val >= 1000:
		return 55
	default:
		return 48
	}
}

type GoogleAutocompleteProvider struct {
	BaseURL    string
	HTTPClient *http.Client
}

func NewGoogleAutocompleteProvider() *GoogleAutocompleteProvider {
	return &GoogleAutocompleteProvider{
		BaseURL:    DefaultGoogleAutocompleteURL,
		HTTPClient: &http.Client{Timeout: 10 * time.Second},
	}
}

func (p *GoogleAutocompleteProvider) Name() string {
	return "google_autocomplete"
}

func autocompletePrefixes(now time.Time) []string {
	prefixes := []string{
		"play online ",
		"browser game ",
		"io game ",
		"online puzzle game ",
		"online racing game ",
		"online card game ",
		"idle game ",
		"2048 ",
		"online sports game ",
	}
	switch now.Month() {
	case time.December, time.January:
		prefixes = append(prefixes, "christmas game ")
	case time.October:
		prefixes = append(prefixes, "halloween game ")
	case time.February:
		prefixes = append(prefixes, "valentine puzzle game ")
	case time.November:
		prefixes = append(prefixes, "thanksgiving game ")
	}
	return prefixes
}

func (p *GoogleAutocompleteProvider) FetchSignals(ctx context.Context, geos []string, _ []string) ([]models.TrendSignal, error) {
	baseURL := strings.TrimSpace(p.BaseURL)
	if baseURL == "" {
		baseURL = DefaultGoogleAutocompleteURL
	}
	client := p.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}
	geo := "US"
	if len(geos) > 0 && strings.TrimSpace(geos[0]) != "" {
		geo = strings.TrimSpace(geos[0])
	}

	now := time.Now().UTC()
	prefixes := autocompletePrefixes(now)

	type aggItem struct {
		displayTerm string
		score       float64
		hits        int
	}
	byTerm := map[string]*aggItem{}
	successCount := 0
	var lastErr error

	for _, prefix := range prefixes {
		q := url.Values{}
		q.Set("client", "firefox")
		q.Set("hl", "en")
		q.Set("gl", strings.ToLower(geo))
		q.Set("q", prefix)

		reqURL := baseURL + "?" + q.Encode()
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
		if err != nil {
			lastErr = err
			continue
		}
		req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; PlayDockTrends/1.0)")

		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		body, readErr := io.ReadAll(io.LimitReader(resp.Body, 512<<10))
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			lastErr = fmt.Errorf("google autocomplete (%s) returned HTTP %d", prefix, resp.StatusCode)
			continue
		}
		if readErr != nil {
			lastErr = readErr
			continue
		}

		var parts []json.RawMessage
		if err := json.Unmarshal(body, &parts); err != nil || len(parts) < 2 {
			lastErr = fmt.Errorf("parse google autocomplete (%s): invalid payload", prefix)
			continue
		}
		var suggestions []string
		if err := json.Unmarshal(parts[1], &suggestions); err != nil {
			lastErr = err
			continue
		}
		successCount++

		for idx, rawSug := range suggestions {
			if !IsAdSenseSafeTerm(rawSug) {
				continue
			}
			stripped := StripGameQueryFiller(rawSug)
			if len([]rune(stripped)) < 3 {
				continue
			}
			// Ignore overly generic 2-char fragments or pure filler leftovers
			if !IsAdSenseSafeTerm(stripped) {
				continue
			}
			rankScore := 100.0 - float64(idx)*8.0
			if rankScore < 25.0 {
				rankScore = 25.0
			}
			cur, ok := byTerm[stripped]
			if !ok {
				byTerm[stripped] = &aggItem{
					displayTerm: strings.TrimSpace(rawSug),
					score:       rankScore,
					hits:        1,
				}
			} else {
				cur.hits++
				if rankScore > cur.score {
					cur.score = rankScore
				}
			}
		}
	}

	if successCount == 0 && lastErr != nil {
		return nil, lastErr
	}

	out := make([]models.TrendSignal, 0, len(byTerm))
	for term, item := range byTerm {
		vel := 1.15
		if item.hits > 1 {
			vel = 1.15 + float64(item.hits-1)*0.15
			if vel > 1.75 {
				vel = 1.75
			}
		}
		out = append(out, models.TrendSignal{
			Term:        term,
			DisplayTerm: item.displayTerm,
			Source:      p.Name(),
			Score:       item.score,
			Velocity:    vel,
			Geo:         geo,
			ObservedAt:  now,
		})
	}
	return out, nil
}
