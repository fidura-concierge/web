package pricing

import (
	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

// HomeWatch prices a one-time visit (standalone price, paid after the visit)
// or an ongoing plan (monthly, billed in advance). h must be validated.
func HomeWatch(h services.HomeWatch, cfg catalog.HomeWatchConfig) Quote {
	if h.Plan == services.HomeWatchOngoing {
		plan, _ := cfg.Plan(h.OngoingPlan)
		amount := int64(plan.Monthly) * 100
		kind := Final
		if plan.StartingAt {
			kind = Estimate // "from" price; the custom plan is quoted after review
		}
		return Quote{
			CheckoutKind:    kind,
			AmountCents:     amount,
			LowCents:        amount,
			HighCents:       amount,
			Period:          PerMonth,
			Timing:          InAdvance,
			DueTodayCents:   amount,
			DurationMinutes: cfg.VisitMinutes,
			StartingAt:      plan.StartingAt,
		}
	}
	q := Quote{
		CheckoutKind:    Final,
		AmountCents:     int64(cfg.OneTime[h.VisitType]) * 100,
		Period:          OneTime,
		Timing:          AfterService,
		DurationMinutes: cfg.VisitMinutes,
	}
	return withRange(q, cfg.EstimateRange.Low, cfg.EstimateRange.High)
}
