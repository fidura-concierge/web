package pricing

import (
	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

// HomeCare gives a preliminary per-visit price (rate × hours per visit). With
// "Not Sure Yet" there is no price: Fidura proposes a plan after an assessment.
func HomeCare(h services.HomeCare, cfg catalog.HomeCareConfig) Quote {
	if h.Schedule == services.CareNotSure {
		return Quote{
			CheckoutKind:       Preliminary,
			Period:             OneTime,
			Timing:             AfterService,
			DurationMinutes:    cfg.AssessmentMinutes,
			AssessmentRequired: true,
		}
	}
	q := Quote{
		CheckoutKind:    Preliminary,
		AmountCents:     int64(cfg.HourlyRate*h.HoursPerVisit) * 100,
		Period:          periodFor(h.Schedule == services.CareOneTime),
		Timing:          AfterService,
		DurationMinutes: h.HoursPerVisit * 60,
	}
	return withRange(q, cfg.EstimateRange)
}
