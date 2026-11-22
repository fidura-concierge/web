package pricing

import "fidura/backend/internal/catalog"

// Hourly prices a visit billed by booked hours: rate × hours + visit fee.
// The amount is an estimate because actual, approved time may differ.
func Hourly(hours int, oneTime bool, cfg catalog.HourlyConfig) Quote {
	period := PerVisit
	if oneTime {
		period = OneTime
	}
	q := Quote{
		CheckoutKind:    Estimate,
		AmountCents:     int64(cfg.HourlyRate*hours+cfg.VisitFee) * 100,
		Period:          period,
		Timing:          AfterService,
		DurationMinutes: hours * 60,
	}
	return withRange(q, cfg.EstimateRange.Low, cfg.EstimateRange.High)
}
