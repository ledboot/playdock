package models

import "time"

type Category struct {
	ID             int64     `json:"id"`
	Name           string    `json:"name"`
	NameEn         string    `json:"nameEn"`
	Slug           string    `json:"slug"`
	Description    string    `json:"description"`
	DescriptionEn  string    `json:"descriptionEn"`
	AccentColor    string    `json:"accentColor"`
	SortOrder      int       `json:"sortOrder"`
	GameCount      int       `json:"gameCount"`
	PublishedCount int       `json:"publishedCount"`
	CreatedAt      time.Time `json:"createdAt"`
}

type CategoryInput struct {
	Name          string `json:"name"`
	NameEn        string `json:"nameEn"`
	Slug          string `json:"slug"`
	Description   string `json:"description"`
	DescriptionEn string `json:"descriptionEn"`
	AccentColor   string `json:"accentColor"`
	SortOrder     *int   `json:"sortOrder"`
}

type Game struct {
	ID                 int64      `json:"id"`
	Title              string     `json:"title"`
	TitleEn            string     `json:"titleEn"`
	Slug               string     `json:"slug"`
	Tagline            string     `json:"tagline"`
	TaglineEn          string     `json:"taglineEn"`
	Description        string     `json:"description"`
	DescriptionEn      string     `json:"descriptionEn"`
	ControlsHint       string     `json:"controlsHint"`
	ControlsHintEn     string     `json:"controlsHintEn"`
	Developer          string     `json:"developer"`
	Version            string     `json:"version"`
	CategoryID         *int64     `json:"categoryId"`
	CategoryName       *string    `json:"categoryName"`
	CategoryNameEn     *string    `json:"categoryNameEn"`
	CategorySlug       *string    `json:"categorySlug"`
	CategoryAccent     *string    `json:"categoryAccent"`
	Tags               []string   `json:"tags"`
	TagsEn             []string   `json:"tagsEn"`
	CoverURL           string     `json:"coverUrl"`
	SourceType         string     `json:"sourceType"` // hosted | external
	Provider           string     `json:"provider"`   // local | external | gamedistribution
	ExternalID         string     `json:"externalId"`
	PlayURL            string     `json:"playUrl"`
	SandboxURL         string     `json:"sandboxUrl"` // Resolved isolated origin URL for iframe
	BundleDir          *string    `json:"bundleDir"`
	AspectRatio        string     `json:"aspectRatio"`
	InputModes         []string   `json:"inputModes"`     // keyboard, mouse, touch, gamepad
	MobileFriendly     bool       `json:"mobileFriendly"` // P0 mobile filter
	Orientation        string     `json:"orientation"`    // landscape | portrait | any
	Status             string     `json:"status"`         // draft | published | archived
	Featured           bool       `json:"featured"`
	SortOrder          int        `json:"sortOrder"`
	PlayCount          int64      `json:"playCount"`
	RatingAvg          float64    `json:"ratingAvg"`
	RatingCount        int64      `json:"ratingCount"`
	HealthStatus       string     `json:"healthStatus"` // unchecked | ok | blocked | error
	HealthDetail       string     `json:"healthDetail"`
	LastCheckedAt      *time.Time `json:"lastCheckedAt"`
	OpenReportsCount   int        `json:"openReportsCount"`
	TrendKeywords      []string   `json:"trendKeywords"`
	ExternalTrendScore float64    `json:"externalTrendScore"`
	TrendReason        string     `json:"trendReason"`
	TrendPinned        bool       `json:"trendPinned"`
	BannerRank         int        `json:"bannerRank"`
	BannerLastShownAt  *time.Time `json:"bannerLastShownAt"`
	PublishedAt        *time.Time `json:"publishedAt"`
	CreatedAt          time.Time  `json:"createdAt"`
	UpdatedAt          time.Time  `json:"updatedAt"`
}

type GameInput struct {
	Title          string   `json:"title"`
	TitleEn        string   `json:"titleEn"`
	Slug           string   `json:"slug"`
	Tagline        string   `json:"tagline"`
	TaglineEn      string   `json:"taglineEn"`
	Description    string   `json:"description"`
	DescriptionEn  string   `json:"descriptionEn"`
	ControlsHint   string   `json:"controlsHint"`
	ControlsHintEn string   `json:"controlsHintEn"`
	Developer      string   `json:"developer"`
	Version        string   `json:"version"`
	CategoryID     *int64   `json:"categoryId"`
	CategorySlug   string   `json:"categorySlug"` // Optional convenience for batch JSON import
	Tags           []string `json:"tags"`
	TagsEn         []string `json:"tagsEn"`
	CoverURL       string   `json:"coverUrl"`
	SourceType     string   `json:"sourceType"`
	PlayURL        string   `json:"playUrl"`
	BundleDir      *string  `json:"bundleDir"`
	AspectRatio    string   `json:"aspectRatio"`
	InputModes     []string `json:"inputModes"`
	MobileFriendly bool     `json:"mobileFriendly"`
	Orientation    string   `json:"orientation"`
	Status         string   `json:"status"`
	Featured       bool     `json:"featured"`
	SortOrder      *int     `json:"sortOrder"`
}

type GameListQuery struct {
	Status       string
	Category     string
	Tag          string
	Q            string
	SourceType   string
	Provider     string
	MobileOnly   bool
	InputMode    string
	HealthStatus string
	Featured     *bool
	Sort         string
	Page         int
	PageSize     int
}

type GameListResponse struct {
	Items      []Game `json:"items"`
	Total      int    `json:"total"`
	Page       int    `json:"page"`
	PageSize   int    `json:"pageSize"`
	TotalPages int    `json:"totalPages"`
}

type BatchActionInput struct {
	IDs        []int64 `json:"ids"`
	Action     string  `json:"action"` // publish | archive | draft | set_category | delete
	CategoryID *int64  `json:"categoryId"`
}

type BatchImportInput struct {
	Items []GameInput `json:"items"`
}

type BatchImportError struct {
	Index int    `json:"index"`
	Title string `json:"title"`
	Error string `json:"error"`
}

type BatchImportResult struct {
	Imported int                `json:"imported"`
	Failed   int                `json:"failed"`
	Games    []Game             `json:"games"`
	Errors   []BatchImportError `json:"errors"`
}

type GameReport struct {
	ID         int64      `json:"id"`
	GameID     int64      `json:"gameId"`
	GameTitle  string     `json:"gameTitle"`
	GameSlug   string     `json:"gameSlug"`
	Reason     string     `json:"reason"`
	Detail     string     `json:"detail"`
	ReporterUA string     `json:"reporterUa"`
	Status     string     `json:"status"` // open | resolved | dismissed
	AdminNote  string     `json:"adminNote"`
	CreatedAt  time.Time  `json:"createdAt"`
	ResolvedAt *time.Time `json:"resolvedAt"`
}

type CreateReportInput struct {
	Reason string `json:"reason"`
	Detail string `json:"detail"`
}

type UpdateReportInput struct {
	Status    string `json:"status"` // open | resolved | dismissed
	AdminNote string `json:"adminNote"`
}

type HealthCheckResult struct {
	GameID       int64     `json:"gameId"`
	HealthStatus string    `json:"healthStatus"`
	HealthDetail string    `json:"healthDetail"`
	CheckedAt    time.Time `json:"checkedAt"`
}

type AdminStats struct {
	TotalGames          int    `json:"totalGames"`
	PublishedGames      int    `json:"publishedGames"`
	DraftGames          int    `json:"draftGames"`
	ArchivedGames       int    `json:"archivedGames"`
	FeaturedGames       int    `json:"featuredGames"`
	TotalPlays          int64  `json:"totalPlays"`
	TotalCategories     int    `json:"totalCategories"`
	HostedGamesCount    int    `json:"hostedGamesCount"`
	GameDistCount       int    `json:"gameDistCount"`
	MobileFriendlyGames int    `json:"mobileFriendlyGames"`
	OpenReports         int    `json:"openReports"`
	UnhealthyGames      int    `json:"unhealthyGames"`
	SandboxOrigin       string `json:"sandboxOrigin"`
}

type GDSyncRequest struct {
	Collection   string   `json:"collection"`
	Category     string   `json:"category"`
	SubType      string   `json:"subType"`
	Tag          string   `json:"tag"`
	Mobile       string   `json:"mobile"`
	Amount       int      `json:"amount"`
	Page         int      `json:"page"`
	SelectedMd5s []string `json:"selectedMd5s"`
	AutoPublish  bool     `json:"autoPublish"`
	FeatureCount int      `json:"featureCount"`
}

type GDSyncResult struct {
	Fetched  int    `json:"fetched"`
	Imported int    `json:"imported"`
	Updated  int    `json:"updated"`
	Games    []Game `json:"games"`
}

// BulkGDSyncRequest walks several catalog pages per category in one call so the
// store can grow from a preview handful to a real catalog without hand-clicking
// every page. All fields are optional; sensible defaults apply.
type BulkGDSyncRequest struct {
	Categories       []string `json:"categories"`       // empty = every mapped storefront category
	PagesPerCategory int      `json:"pagesPerCategory"` // default 3, capped at 10
	AmountPerPage    int      `json:"amountPerPage"`    // default/ceiling 100 (upstream max)
	Mobile           string   `json:"mobile"`           // all | true | false
	AutoPublish      bool     `json:"autoPublish"`
	FeatureCount     int      `json:"featureCount"`
	MaxTotal         int      `json:"maxTotal"` // stop after N unique titles, default 600
}

type BulkGDSyncResult struct {
	Categories []string       `json:"categories"`
	Requests   int            `json:"requests"`
	Fetched    int            `json:"fetched"`
	Total      int            `json:"total"` // unique titles discovered
	Written    int            `json:"written"`
	Imported   int            `json:"imported"`
	Updated    int            `json:"updated"`
	ByCategory map[string]int `json:"byCategory"`
	Errors     []string       `json:"errors"`
}

type AuditLog struct {
	ID         int64     `json:"id"`
	Actor      string    `json:"actor"`
	Action     string    `json:"action"`
	TargetType string    `json:"targetType"`
	TargetName string    `json:"targetName"`
	Detail     string    `json:"detail"`
	CreatedAt  time.Time `json:"createdAt"`
}

type UploadBundleResponse struct {
	PlayURL    string `json:"playUrl"`
	SandboxURL string `json:"sandboxUrl"`
	BundleDir  string `json:"bundleDir"`
	EntryFile  string `json:"entryFile"`
	FileCount  int    `json:"fileCount"`
	TotalBytes int64  `json:"totalBytes"`
}

type UploadCoverResponse struct {
	CoverURL  string `json:"coverUrl"`
	Filename  string `json:"filename"`
	SizeBytes int64  `json:"sizeBytes"`
}

type SiteSettings struct {
	GscVerificationCode    string    `json:"gscVerificationCode"`
	GscHtmlFileName        string    `json:"gscHtmlFileName"`
	GscHtmlFileContent     string    `json:"gscHtmlFileContent"`
	BingVerificationCode   string    `json:"bingVerificationCode"`
	IndexNowKey            string    `json:"indexNowKey"`
	GtmContainerId         string    `json:"gtmContainerId"`
	AdsenseClientId        string    `json:"adsenseClientId"`
	AdsenseEnabled         bool      `json:"adsenseEnabled"`
	AdsenseAutoAds         bool      `json:"adsenseAutoAds"`
	AdsenseSlotHomeTop     string    `json:"adsenseSlotHomeTop"`
	AdsenseSlotCategoryTop string    `json:"adsenseSlotCategoryTop"`
	AdsenseSlotGameBottom  string    `json:"adsenseSlotGameBottom"`
	AdsenseSlotGameSidebar string    `json:"adsenseSlotGameSidebar"`
	AdsTxtCustomLines      string    `json:"adsTxtCustomLines"`
	ContactEmail           string    `json:"contactEmail"`
	UpdatedAt              time.Time `json:"updatedAt"`
}

type IndexNowPingResult struct {
	SubmittedCount int    `json:"submittedCount"`
	Endpoint       string `json:"endpoint"`
	StatusCode     int    `json:"statusCode"`
	Message        string `json:"message"`
}

type AdminSecuritySettings struct {
	AdminPath string    `json:"adminPath"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type TrendSettings struct {
	Enabled                  bool      `json:"enabled"`
	IntervalHours            int       `json:"intervalHours"`
	Geos                     []string  `json:"geos"`
	EnableGoogleRSS          bool      `json:"enableGoogleRss"`
	EnableGoogleAutocomplete bool      `json:"enableGoogleAutocomplete"`
	EnableBigQuery           bool      `json:"enableBigQuery"`
	BigQueryProjectID        string    `json:"bigqueryProjectId"`
	BigQueryCredentialsJSON  string    `json:"bigqueryCredentialsJson,omitempty"`
	HasBigQueryCredentials   bool      `json:"hasBigQueryCredentials"`
	ClearBigQueryCredentials bool      `json:"clearBigQueryCredentials,omitempty"`
	EnableSerpAPI            bool      `json:"enableSerpApi"`
	SerpAPIKey               string    `json:"serpApiKey,omitempty"`
	HasSerpAPIKey            bool      `json:"hasSerpApiKey"`
	ClearSerpAPIKey          bool      `json:"clearSerpApiKey,omitempty"`
	AutoDiscoverMode         string    `json:"autoDiscoverMode"` // off | draft | publish
	MaxDiscoverPerRun        int       `json:"maxDiscoverPerRun"`
	MaxPublishedCap          int       `json:"maxPublishedCap"`
	MinOriginalsInBanner     int       `json:"minOriginalsInBanner"`
	MaxPerCategoryInBanner   int       `json:"maxPerCategoryInBanner"`
	CooldownDays             int       `json:"cooldownDays"`
	UpdatedAt                time.Time `json:"updatedAt"`
}

type TrendSignal struct {
	Term        string    `json:"term"`
	DisplayTerm string    `json:"displayTerm"`
	Source      string    `json:"source"`
	Score       float64   `json:"score"`
	Velocity    float64   `json:"velocity"`
	Traffic     string    `json:"traffic,omitempty"`
	Geo         string    `json:"geo,omitempty"`
	ObservedAt  time.Time `json:"observedAt"`
}

type TrendBannerPick struct {
	Rank         int     `json:"rank"`
	GameID       int64   `json:"gameId"`
	Slug         string  `json:"slug"`
	Title        string  `json:"title"`
	TitleEn      string  `json:"titleEn"`
	CategorySlug string  `json:"categorySlug"`
	SourceType   string  `json:"sourceType"`
	Pinned       bool    `json:"pinned"`
	Score        float64 `json:"score"`
	Reason       string  `json:"reason"`
}

type TrendDiscoveredItem struct {
	GameID       int64  `json:"gameId"`
	Slug         string `json:"slug"`
	Title        string `json:"title"`
	CategorySlug string `json:"categorySlug"`
	Action       string `json:"action"` // reactivated_draft | reactivated_published | imported_draft | imported_published
	MatchedTerm  string `json:"matchedTerm"`
	Source       string `json:"source"` // archive | gamedistribution
}

type TrendRunDetails struct {
	TopSignals     []TrendSignal         `json:"topSignals"`
	BannerPicks    []TrendBannerPick     `json:"bannerPicks"`
	Discovered     []TrendDiscoveredItem `json:"discovered"`
	ProviderErrors map[string]string     `json:"providerErrors,omitempty"`
}

type TrendRun struct {
	ID              int64           `json:"id"`
	TriggerType     string          `json:"triggerType"`
	Actor           string          `json:"actor"`
	Status          string          `json:"status"`
	ProvidersUsed   []string        `json:"providersUsed"`
	SignalCount     int             `json:"signalCount"`
	BannerUpdated   int             `json:"bannerUpdated"`
	DiscoveredCount int             `json:"discoveredCount"`
	Summary         string          `json:"summary"`
	Details         TrendRunDetails `json:"details"`
	StartedAt       time.Time       `json:"startedAt"`
	FinishedAt      time.Time       `json:"finishedAt"`
}

type TrendOverview struct {
	Settings        TrendSettings `json:"settings"`
	BannerGames     []Game        `json:"bannerGames"`
	DraftCandidates []Game        `json:"draftCandidates"`
	RecentRuns      []TrendRun    `json:"recentRuns"`
	IsRunning       bool          `json:"isRunning"`
	NextScheduledAt *time.Time    `json:"nextScheduledAt"`
}
