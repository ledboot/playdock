package trends

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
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
	DefaultBigQueryAPIBase = "https://bigquery.googleapis.com/bigquery/v2"
	DefaultSerpAPIBase     = "https://serpapi.com/search.json"
)

type serviceAccountKey struct {
	ClientEmail string `json:"client_email"`
	PrivateKey  string `json:"private_key"`
	TokenURI    string `json:"token_uri"`
}

type BigQueryTrendsProvider struct {
	ProjectID       string
	CredentialsJSON string
	TokenURL        string
	QueryBaseURL    string
	HTTPClient      *http.Client
}

func NewBigQueryTrendsProvider(projectID, credsJSON string) *BigQueryTrendsProvider {
	return &BigQueryTrendsProvider{
		ProjectID:       strings.TrimSpace(projectID),
		CredentialsJSON: strings.TrimSpace(credsJSON),
		QueryBaseURL:    DefaultBigQueryAPIBase,
		HTTPClient:      &http.Client{Timeout: 25 * time.Second},
	}
}

func (p *BigQueryTrendsProvider) Name() string {
	return "bigquery"
}

func (p *BigQueryTrendsProvider) FetchSignals(ctx context.Context, geos []string, _ []string) ([]models.TrendSignal, error) {
	if p.ProjectID == "" || p.CredentialsJSON == "" {
		return nil, errors.New("BigQuery Project ID 或 Service Account 凭证未配置")
	}
	client := p.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 25 * time.Second}
	}

	var sa serviceAccountKey
	if err := json.Unmarshal([]byte(p.CredentialsJSON), &sa); err != nil {
		return nil, fmt.Errorf("解析 BigQuery Service Account JSON 失败: %w", err)
	}
	if strings.TrimSpace(sa.ClientEmail) == "" || strings.TrimSpace(sa.PrivateKey) == "" {
		return nil, errors.New("Service Account JSON 缺少 client_email 或 private_key")
	}
	tokenURI := strings.TrimSpace(p.TokenURL)
	if tokenURI == "" {
		tokenURI = strings.TrimSpace(sa.TokenURI)
	}
	if tokenURI == "" {
		tokenURI = "https://oauth2.googleapis.com/token"
	}

	accessToken, err := fetchGoogleOAuthToken(ctx, client, sa.ClientEmail, sa.PrivateKey, tokenURI)
	if err != nil {
		return nil, err
	}

	baseURL := strings.TrimRight(strings.TrimSpace(p.QueryBaseURL), "/")
	if baseURL == "" {
		baseURL = DefaultBigQueryAPIBase
	}

	hasUS := false
	var intlGeos []string
	for _, raw := range geos {
		g := strings.ToUpper(strings.TrimSpace(raw))
		if g == "US" {
			hasUS = true
		} else if len(g) == 2 {
			intlGeos = append(intlGeos, g)
		}
	}
	if !hasUS && len(intlGeos) == 0 {
		hasUS = true
	}

	var out []models.TrendSignal
	now := time.Now().UTC()

	if hasUS {
		sql := `
SELECT term, MAX(score) AS score, MAX(percent_gain) AS percent_gain
FROM ` + "`bigquery-public-data.google_trends.top_rising_terms`" + `
WHERE refresh_date = (
  SELECT MAX(refresh_date)
  FROM ` + "`bigquery-public-data.google_trends.top_rising_terms`" + `
  WHERE refresh_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)
)
  AND (
    LOWER(term) LIKE '%game%' OR LOWER(term) LIKE '%puzzle%' OR LOWER(term) LIKE '%chess%'
    OR LOWER(term) LIKE '%solitaire%' OR LOWER(term) LIKE '%mahjong%' OR LOWER(term) LIKE '%christmas%'
    OR LOWER(term) LIKE '%soccer%' OR LOWER(term) LIKE '%basketball%' OR LOWER(term) LIKE '%tennis%'
    OR LOWER(term) LIKE '%racing%' OR LOWER(term) LIKE '%snake%' OR LOWER(term) LIKE '%arcade%'
    OR LOWER(term) LIKE '%2048%' OR LOWER(term) LIKE '%card%' OR LOWER(term) LIKE '%.io%'
  )
GROUP BY term
ORDER BY percent_gain DESC, score DESC
LIMIT 40`
		rows, qErr := runBigQuerySQL(ctx, client, baseURL, p.ProjectID, accessToken, sql)
		if qErr != nil {
			return nil, qErr
		}
		out = append(out, mapBigQueryRows(rows, p.Name(), "US", now)...)
	}

	if len(intlGeos) > 0 {
		quoted := make([]string, 0, len(intlGeos))
		for _, g := range intlGeos {
			quoted = append(quoted, fmt.Sprintf("'%s'", g))
		}
		sql := fmt.Sprintf(`
SELECT term, MAX(score) AS score, MAX(percent_gain) AS percent_gain
FROM `+"`bigquery-public-data.google_trends.international_top_rising_terms`"+`
WHERE refresh_date = (
  SELECT MAX(refresh_date)
  FROM `+"`bigquery-public-data.google_trends.international_top_rising_terms`"+`
  WHERE refresh_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)
)
  AND country_code IN (%s)
  AND (
    LOWER(term) LIKE '%%game%%' OR LOWER(term) LIKE '%%puzzle%%' OR LOWER(term) LIKE '%%chess%%'
    OR LOWER(term) LIKE '%%solitaire%%' OR LOWER(term) LIKE '%%mahjong%%' OR LOWER(term) LIKE '%%christmas%%'
    OR LOWER(term) LIKE '%%soccer%%' OR LOWER(term) LIKE '%%basketball%%' OR LOWER(term) LIKE '%%tennis%%'
    OR LOWER(term) LIKE '%%racing%%' OR LOWER(term) LIKE '%%snake%%' OR LOWER(term) LIKE '%%arcade%%'
    OR LOWER(term) LIKE '%%2048%%' OR LOWER(term) LIKE '%%card%%' OR LOWER(term) LIKE '%%.io%%'
  )
GROUP BY term
ORDER BY percent_gain DESC, score DESC
LIMIT 40`, strings.Join(quoted, ","))
		rows, qErr := runBigQuerySQL(ctx, client, baseURL, p.ProjectID, accessToken, sql)
		if qErr != nil && len(out) == 0 {
			return nil, qErr
		}
		out = append(out, mapBigQueryRows(rows, p.Name(), intlGeos[0], now)...)
	}

	return out, nil
}

func mapBigQueryRows(rows [][]string, source, geo string, now time.Time) []models.TrendSignal {
	var out []models.TrendSignal
	for _, r := range rows {
		if len(r) < 3 {
			continue
		}
		rawTerm := strings.TrimSpace(r[0])
		if !IsAdSenseSafeTerm(rawTerm) {
			continue
		}
		cleaned := StripGameQueryFiller(rawTerm)
		if len([]rune(cleaned)) < 3 {
			cleaned = strings.ToLower(rawTerm)
		}
		score, _ := strconv.ParseFloat(r[1], 64)
		if score <= 0 {
			score = 60
		}
		if score > 100 {
			score = 100
		}
		gain, _ := strconv.ParseFloat(r[2], 64)
		vel := 1.15 + gain/200.0
		if vel < 1.15 {
			vel = 1.15
		}
		if vel > 2.5 {
			vel = 2.5
		}
		out = append(out, models.TrendSignal{
			Term:        cleaned,
			DisplayTerm: rawTerm,
			Source:      source,
			Score:       score,
			Velocity:    vel,
			Traffic:     fmt.Sprintf("+%.0f%%", gain),
			Geo:         geo,
			ObservedAt:  now,
		})
	}
	return out
}

func fetchGoogleOAuthToken(ctx context.Context, client *http.Client, clientEmail, privateKeyPEM, tokenURI string) (string, error) {
	block, _ := pem.Decode([]byte(privateKeyPEM))
	if block == nil {
		return "", errors.New("BigQuery private_key PEM 格式无效")
	}
	parsedKey, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		rsaKey, rsaErr := x509.ParsePKCS1PrivateKey(block.Bytes)
		if rsaErr != nil {
			return "", fmt.Errorf("解析 BigQuery 私钥失败: %w", err)
		}
		parsedKey = rsaKey
	}
	priv, ok := parsedKey.(*rsa.PrivateKey)
	if !ok {
		return "", errors.New("BigQuery 私钥不是 RSA 类型")
	}

	now := time.Now().UTC()
	headerJSON, _ := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT"})
	claimsJSON, _ := json.Marshal(map[string]any{
		"iss":   clientEmail,
		"scope": "https://www.googleapis.com/auth/bigquery.readonly",
		"aud":   tokenURI,
		"iat":   now.Unix(),
		"exp":   now.Add(55 * time.Minute).Unix(),
	})

	signingInput := base64.RawURLEncoding.EncodeToString(headerJSON) + "." + base64.RawURLEncoding.EncodeToString(claimsJSON)
	sum := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, priv, crypto.SHA256, sum[:])
	if err != nil {
		return "", fmt.Errorf("签名 BigQuery JWT 失败: %w", err)
	}
	assertion := signingInput + "." + base64.RawURLEncoding.EncodeToString(sig)

	form := url.Values{}
	form.Set("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer")
	form.Set("assertion", assertion)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, tokenURI, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("请求 Google OAuth Token 失败: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 256<<10))
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Google OAuth 返回 HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	var tokResp struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.Unmarshal(body, &tokResp); err != nil || tokResp.AccessToken == "" {
		return "", errors.New("Google OAuth 响应缺少 access_token")
	}
	return tokResp.AccessToken, nil
}

func runBigQuerySQL(ctx context.Context, client *http.Client, baseURL, projectID, accessToken, sql string) ([][]string, error) {
	payload := map[string]any{
		"query":        sql,
		"useLegacySql": false,
		"timeoutMs":    15000,
	}
	bodyBytes, _ := json.Marshal(payload)
	reqURL := fmt.Sprintf("%s/projects/%s/queries", baseURL, url.PathEscape(projectID))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, reqURL, bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("请求 BigQuery 查询失败: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("BigQuery 返回 HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}

	var parsed struct {
		Rows []struct {
			F []struct {
				V any `json:"v"`
			} `json:"f"`
		} `json:"rows"`
	}
	if err := json.Unmarshal(respBody, &parsed); err != nil {
		return nil, fmt.Errorf("解析 BigQuery 响应失败: %w", err)
	}
	out := make([][]string, 0, len(parsed.Rows))
	for _, r := range parsed.Rows {
		cols := make([]string, 0, len(r.F))
		for _, cell := range r.F {
			if cell.V == nil {
				cols = append(cols, "")
			} else {
				cols = append(cols, fmt.Sprintf("%v", cell.V))
			}
		}
		out = append(out, cols)
	}
	return out, nil
}

type SerpAPIProvider struct {
	APIKey     string
	BaseURL    string
	HTTPClient *http.Client
}

func NewSerpAPIProvider(apiKey string) *SerpAPIProvider {
	return &SerpAPIProvider{
		APIKey:     strings.TrimSpace(apiKey),
		BaseURL:    DefaultSerpAPIBase,
		HTTPClient: &http.Client{Timeout: 20 * time.Second},
	}
}

func (p *SerpAPIProvider) Name() string {
	return "serpapi"
}

func (p *SerpAPIProvider) FetchSignals(ctx context.Context, geos []string, seedKeywords []string) ([]models.TrendSignal, error) {
	if p.APIKey == "" {
		return nil, errors.New("SerpApi API Key 未配置")
	}
	client := p.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 20 * time.Second}
	}
	baseURL := strings.TrimSpace(p.BaseURL)
	if baseURL == "" {
		baseURL = DefaultSerpAPIBase
	}
	geo := "US"
	if len(geos) > 0 && strings.TrimSpace(geos[0]) != "" {
		geo = strings.TrimSpace(geos[0])
	}

	const anchor = "2048 game"
	var terms []string
	for _, kw := range seedKeywords {
		c := strings.TrimSpace(kw)
		if c != "" && !strings.EqualFold(c, anchor) {
			terms = append(terms, c)
		}
		if len(terms) >= 16 {
			break
		}
	}

	now := time.Now().UTC()
	var out []models.TrendSignal
	var lastErr error
	successCount := 0

	// 1. Anchor-normalized TIMESERIES batches (max 4 batches of 4 terms + anchor)
	for i := 0; i < len(terms); i += 4 {
		end := i + 4
		if end > len(terms) {
			end = len(terms)
		}
		batch := append([]string{anchor}, terms[i:end]...)

		q := url.Values{}
		q.Set("engine", "google_trends")
		q.Set("cat", "8")
		q.Set("geo", geo)
		q.Set("date", "today 1-m")
		q.Set("data_type", "TIMESERIES")
		q.Set("q", strings.Join(batch, ","))
		q.Set("api_key", p.APIKey)

		req, err := http.NewRequestWithContext(ctx, http.MethodGet, baseURL+"?"+q.Encode(), nil)
		if err != nil {
			lastErr = err
			continue
		}
		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		body, readErr := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			lastErr = fmt.Errorf("serpapi timeseries HTTP %d", resp.StatusCode)
			continue
		}
		if readErr != nil {
			lastErr = readErr
			continue
		}

		var tsResp struct {
			InterestOverTime struct {
				TimelineData []struct {
					Values []struct {
						Query          string `json:"query"`
						ExtractedValue int    `json:"extracted_value"`
					} `json:"values"`
				} `json:"timeline_data"`
			} `json:"interest_over_time"`
		}
		if err := json.Unmarshal(body, &tsResp); err != nil {
			lastErr = err
			continue
		}
		successCount++

		timeline := tsResp.InterestOverTime.TimelineData
		if len(timeline) == 0 {
			continue
		}
		sums30 := map[string]float64{}
		sums7 := map[string]float64{}
		cnt30 := map[string]int{}
		cnt7 := map[string]int{}
		start7 := len(timeline) - 7
		if start7 < 0 {
			start7 = 0
		}
		for idx, pt := range timeline {
			for _, v := range pt.Values {
				sums30[v.Query] += float64(v.ExtractedValue)
				cnt30[v.Query]++
				if idx >= start7 {
					sums7[v.Query] += float64(v.ExtractedValue)
					cnt7[v.Query]++
				}
			}
		}

		anchorAvg7 := 1.0
		if cnt7[anchor] > 0 && sums7[anchor]/float64(cnt7[anchor]) > 1.0 {
			anchorAvg7 = sums7[anchor] / float64(cnt7[anchor])
		}

		for _, candidate := range batch {
			if cnt30[candidate] == 0 || cnt7[candidate] == 0 {
				continue
			}
			avg30 := sums30[candidate] / float64(cnt30[candidate])
			avg7 := sums7[candidate] / float64(cnt7[candidate])
			if avg7 <= 0 {
				continue
			}
			vel := 1.0
			if avg30 > 0 {
				vel = avg7 / avg30
			}
			if vel > 2.4 {
				vel = 2.4
			}
			normVol := (avg7 / anchorAvg7) * 55.0
			if normVol > 100 {
				normVol = 100
			}
			if normVol < 15 {
				normVol = 15
			}
			cleaned := StripGameQueryFiller(candidate)
			if len([]rune(cleaned)) < 3 {
				cleaned = strings.ToLower(candidate)
			}
			out = append(out, models.TrendSignal{
				Term:        cleaned,
				DisplayTerm: candidate,
				Source:      p.Name(),
				Score:       normVol,
				Velocity:    vel,
				Geo:         geo,
				ObservedAt:  now,
			})
		}
	}

	// 2. Rising & Breakout related queries for browser games
	rq := url.Values{}
	rq.Set("engine", "google_trends")
	rq.Set("cat", "8")
	rq.Set("geo", geo)
	rq.Set("date", "now 7-d")
	rq.Set("data_type", "RELATED_QUERIES")
	rq.Set("q", "browser games")
	rq.Set("api_key", p.APIKey)

	if req, err := http.NewRequestWithContext(ctx, http.MethodGet, baseURL+"?"+rq.Encode(), nil); err == nil {
		if resp, err := client.Do(req); err == nil {
			body, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
			_ = resp.Body.Close()
			if resp.StatusCode == http.StatusOK {
				var relResp struct {
					RelatedQueries struct {
						Rising []struct {
							Query          string `json:"query"`
							Value          string `json:"value"`
							ExtractedValue int    `json:"extracted_value"`
						} `json:"rising"`
					} `json:"related_queries"`
				}
				if json.Unmarshal(body, &relResp) == nil {
					successCount++
					for _, item := range relResp.RelatedQueries.Rising {
						if !IsAdSenseSafeTerm(item.Query) {
							continue
						}
						cleaned := StripGameQueryFiller(item.Query)
						if len([]rune(cleaned)) < 3 {
							continue
						}
						vel := 1.4
						score := 72.0
						if strings.EqualFold(strings.TrimSpace(item.Value), "Breakout") {
							vel = 2.2
							score = 92
						} else if item.ExtractedValue > 0 {
							vel = 1.2 + float64(item.ExtractedValue)/250.0
							if vel > 2.0 {
								vel = 2.0
							}
						}
						out = append(out, models.TrendSignal{
							Term:        cleaned,
							DisplayTerm: item.Query,
							Source:      p.Name(),
							Score:       score,
							Velocity:    vel,
							Traffic:     item.Value,
							Geo:         geo,
							ObservedAt:  now,
						})
					}
				}
			}
		}
	}

	if successCount == 0 && lastErr != nil {
		return nil, lastErr
	}
	return out, nil
}
