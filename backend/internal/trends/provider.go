package trends

import (
	"context"
	"sort"
	"strings"

	"github.com/playdock/game-hub-backend/internal/models"
)

type Provider interface {
	Name() string
	FetchSignals(ctx context.Context, geos []string, seedKeywords []string) ([]models.TrendSignal, error)
}

func AggregateSignals(signals []models.TrendSignal) []models.TrendSignal {
	type bucket struct {
		sig     models.TrendSignal
		sources map[string]bool
	}
	byTerm := make(map[string]*bucket)

	for _, raw := range signals {
		term := strings.ToLower(strings.TrimSpace(raw.Term))
		if term == "" {
			continue
		}
		if raw.Score <= 0 {
			continue
		}
		vel := raw.Velocity
		if vel <= 0 {
			vel = 1.0
		}

		b, ok := byTerm[term]
		if !ok {
			sig := raw
			sig.Term = term
			if strings.TrimSpace(sig.DisplayTerm) == "" {
				sig.DisplayTerm = strings.TrimSpace(raw.Term)
			}
			sig.Velocity = vel
			b = &bucket{
				sig:     sig,
				sources: map[string]bool{},
			}
			if sig.Source != "" {
				b.sources[sig.Source] = true
			}
			byTerm[term] = b
			continue
		}

		if raw.Source != "" {
			b.sources[raw.Source] = true
		}
		if raw.Score > b.sig.Score {
			b.sig.Score = raw.Score
		}
		if vel > b.sig.Velocity {
			b.sig.Velocity = vel
		}
		if b.sig.Traffic == "" && raw.Traffic != "" {
			b.sig.Traffic = raw.Traffic
		}
		if raw.ObservedAt.After(b.sig.ObservedAt) {
			b.sig.ObservedAt = raw.ObservedAt
		}
	}

	out := make([]models.TrendSignal, 0, len(byTerm))
	for _, b := range byTerm {
		if len(b.sources) > 1 {
			boost := 1.0 + float64(len(b.sources)-1)*0.15
			b.sig.Score *= boost
			if b.sig.Score > 125 {
				b.sig.Score = 125
			}
		}
		if len(b.sources) > 0 {
			srcs := make([]string, 0, len(b.sources))
			for s := range b.sources {
				srcs = append(srcs, s)
			}
			sort.Strings(srcs)
			b.sig.Source = strings.Join(srcs, ",")
		}
		out = append(out, b.sig)
	}

	sort.Slice(out, func(i, j int) bool {
		wi := out[i].Score * out[i].Velocity
		wj := out[j].Score * out[j].Velocity
		if wi != wj {
			return wi > wj
		}
		return out[i].Term < out[j].Term
	})

	return out
}
