package pricing

import (
	"math"

	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

// Cleaning prices one visit. c must already be validated. See
// catalog.CleaningPricing for the model.
func Cleaning(c services.Cleaning, cfg catalog.CleaningConfig) Quote {
	p := cfg.Pricing
	base := float64(p.Base[c.Type])

	price := base
	price += float64(c.SquareFeet-p.Reference.SquareFeet) / 100 * float64(p.PerHundredSqFt)
	price += float64((c.Bedrooms - p.Reference.Bedrooms) * p.PerBedroom)
	price += float64((c.FullBathrooms - p.Reference.FullBathrooms) * p.PerFullBathroom)
	price += float64(c.HalfBathrooms * p.PerHalfBathroom)
	price += float64((c.HomeLevels - 1) * p.PerExtraLevel)
	price += float64(p.Pets[c.Pets])
	price = math.Max(price, base/2)

	labor := price
	price *= 1 - p.FrequencyDiscount[c.Frequency]

	extras := 0.0
	if c.RotatingDeep {
		extras += float64(p.RotatingDeepPerVisit)
	}
	for _, a := range c.AddOns {
		extras += float64(p.AddOns[a])
	}
	price += extras

	period := PerVisit
	if c.Frequency == services.FrequencyOneTime {
		period = OneTime
	}

	q := Quote{
		CheckoutKind:    Final,
		AmountCents:     roundTo5(price * 100),
		Period:          period,
		Timing:          AfterService,
		DueTodayCents:   0,
		DurationMinutes: roundMinutes((labor+extras)/float64(p.HourlyEquivalent)*60, 120, 480),
	}
	return withRange(q, cfg.EstimateRange.Low, cfg.EstimateRange.High)
}
