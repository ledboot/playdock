package trends

import (
	"regexp"
	"strings"
)

var (
	reNonWebPlatform = regexp.MustCompile(`(?i)\b(steam|ps5|ps4|playstation|xbox|switch|nintendo|apk|ipa|download|torrent|crack|repack|fitgirl|trailer|patch notes|tier list|walkthrough|netflix|movie|film|episode|season|tv show|nfl|nba|mlb|nhl|espn|weather|stock|crypto|bitcoin|election|trump|biden|maga|iphone|android app|google play|app store)\b`)

	reWordDeny = regexp.MustCompile(`(?i)\b(casino|slot|slots|poker|blackjack|roulette|baccarat|betting|jackpot|bingo|gambl\w*|vegas|texas hold\w*|scratch card|wager|lottery|sexy|bikini|kiss|kissing|pregnant|birth|surgery|strip|stripper|nude|naked|hot girl|waifu|hentai|bra|lingerie|dating|twerk|butt|boob|seduc\w*|flirt|romance|boyfriend|girlfriend|love story|mental hospital|gore|blood|bloody|murder\w*|massacre|torture|suicide|terrorist|gangster|mafia|crime|criminal|drug\w*|weed|cannabis|cocaine|meth|alcohol|drunk\w*|beer|vodka|whiskey|vape|cigarette|assassin|hitman|slaughter|brutal|headshot|sniper|zombie\w*|horror|scary|demon|devil|hell|kill|killer|killing|death|dead|die|weapon|rifle|pistol|shotgun|warfare|army|military|soldier|combat|swat|police|prison|jail|robbery|heist|thief|steal|brawl|katana|knife|goon|gun|guns|gunbox|gunship|mob|gopnik|minecraft|minicraft|craftsman|roblox|obby|mario|luigi|pokemon|pikachu|sonic|gta|grand theft|fortnite|among us|amongus|squid|subway|fnaf|freddy|naruto|goku|dragon ball|spiderman|spider-man|batman|superman|avengers|disney|frozen|elsa|barbie|harry potter|star wars|peppa|spongebob|tom and jerry|hello kitty|sanrio|sprunki|brainrot|skibidi|huggy|poppy|labubu|plants vs zombies|pvz|granny|choo|noob|tralalero|kpop|wednesday|stranger things|fall guys|stumble|clash royale|clash of clans|angry birds|cut the rope|candy crush|fruit ninja|temple run|flappy|pacman|pac-man|tetris|uno|monopoly|scrabble|wordle|baldi|bendy|undertale|fnf|friday night funkin|toca|gacha|stickman|impostor|imposter|onu|asmr|makeover|dress up|makeup|salon|nail|haircut|dentist|doctor|hospital|princess|mermaid|unicorn|reward ad|rewarded ad|watch an ad|watch a reward ad|trump|biden|maga)\b`)

	reSubstrDeny = regexp.MustCompile(`(?i)(casino|poker|blackjack|roulette|baccarat|betting|jackpot|bingo|gambl|vegas|lottery|bikini|kiss|pregnant|stripper|hentai|lingerie|twerk|boob|boyfriend|girlfriend|mental hospital|gore|bloody|murder|massacre|torture|suicide|terrorist|gangster|mafia|cocaine|cannabis|drunk|vodka|whiskey|assassin|hitman|slaughter|headshot|sniper|zombie|gunbox|gunship|gopnik|minecraft|minicraft|craftsman|roblox|obby|pikachu|fortnite|amongus|among us|squid|subway|fnaf|freddy|naruto|goku|spiderman|spider-man|batman|superman|avengers|disney|barbie|harry potter|star wars|peppa|spongebob|hello kitty|sanrio|sprunki|brainrot|skibidi|huggy|labubu|plants vs zombies|granny|tralalero|stranger things|stumble|clash royale|clash of clans|angry birds|candy crush|fruit ninja|temple run|flappy|pacman|pac-man|tetris|monopoly|scrabble|wordle|baldi|undertale|friday night funkin|toca|gacha|stickman|impostor|imposter|dino-game|makeover|makeup|haircut|dentist|princess|mermaid|unicorn)`)

	reFillerTokens = regexp.MustCompile(`(?i)\b(free|online|browser|games|game|html5|webgl|no download|without download|play|unblocked|sites|websites|website|site|for kids|kids|apps|app|best|top|to play|with friends|pc|web|new|google|yahoo|msn)\b`)

	reEdgeConnector = regexp.MustCompile(`(?i)^(?:for|to|with|and|or|the|of|in|on|at|by|from|a|an)\b|\b(?:for|to|with|and|or|the|of|in|on|at|by|from|a|an)$`)

	reOnlyStopwords = regexp.MustCompile(`(?i)^(?:for|to|with|and|or|the|of|in|on|at|by|from|a|an)(?:\s+(?:for|to|with|and|or|the|of|in|on|at|by|from|a|an))*$`)

	rePortalStopTerms = regexp.MustCompile(`(?i)\b(poki|crazygames|crazy games|kizi|friv|y8|miniclip|coolmath|cool math|kongregate|armor games|itch\.io|newgrounds|hooda math|abcya|addicting games|agame|yiv|lagged|now\.gg|maker|streaming|engine|editor|tutorial|github|reddit|discord|wikipedia|chrome extension|extension|unblocked|meaning|ideas|ports|nowhere to run|66|76|77|911)\b`)
)

func IsNonWebPlatformTerm(term string) bool {
	return reNonWebPlatform.MatchString(term)
}

func IsAdSenseSafeTerm(term string) bool {
	cleaned := strings.TrimSpace(term)
	if len(cleaned) < 2 || reOnlyStopwords.MatchString(cleaned) {
		return false
	}
	if IsNonWebPlatformTerm(cleaned) || rePortalStopTerms.MatchString(cleaned) {
		return false
	}
	return !reWordDeny.MatchString(cleaned) && !reSubstrDeny.MatchString(cleaned)
}

func IsAdSenseSafeGame(title, slug, description string, tags []string, playURL string) bool {
	cleanTitle := strings.TrimSpace(title)
	cleanDesc := strings.TrimSpace(description)
	if len([]rune(cleanTitle)) < 3 || len([]rune(cleanDesc)) < 220 {
		return false
	}
	lowerPlay := strings.ToLower(strings.TrimSpace(playURL))
	if !strings.HasPrefix(lowerPlay, "https://") && !strings.HasPrefix(lowerPlay, "/hosted-games/") {
		return false
	}
	combined := cleanTitle + " " + strings.ReplaceAll(slug, "-", " ") + " " + slug + " " + cleanDesc + " " + strings.Join(tags, " ")
	if reWordDeny.MatchString(combined) || reSubstrDeny.MatchString(combined) {
		return false
	}
	return true
}

func StripGameQueryFiller(raw string) string {
	cleaned := reFillerTokens.ReplaceAllString(strings.ToLower(raw), " ")
	for {
		cleaned = strings.Join(strings.Fields(cleaned), " ")
		trimmed := reEdgeConnector.ReplaceAllString(cleaned, "")
		trimmed = strings.Join(strings.Fields(trimmed), " ")
		if trimmed == cleaned {
			break
		}
		cleaned = trimmed
	}
	return strings.TrimSpace(cleaned)
}
