package pricing

import (
	"testing"

	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

func TestHomeCare(t *testing.T) {
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	cfg := cat.Services.HomeCare

	// Mockup: ongoing care, 3 days/week, 4 hours per visit → $160–$190, preliminary $176.
	q := HomeCare(services.HomeCare{Schedule: services.CareOngoing, DaysPerWeek: 3, HoursPerVisit: 4}, cfg)
	if q.AmountCents != 17600 || q.LowCents != 16000 || q.HighCents != 19000 || q.CheckoutKind != Preliminary ||
		q.Period != PerVisit || q.DurationMinutes != 240 {
		t.Errorf("ongoing = %+v", q)
	}

	if q := HomeCare(services.HomeCare{Schedule: services.CareOneTime, HoursPerVisit: 2}, cfg); q.Period != OneTime || q.AmountCents != 8800 {
		t.Errorf("one-time = %+v", q)
	}

	q = HomeCare(services.HomeCare{Schedule: services.CareNotSure}, cfg)
	if !q.AssessmentRequired || q.AmountCents != 0 || q.LowCents != 0 || q.DurationMinutes != cfg.AssessmentMinutes {
		t.Errorf("not sure = %+v", q)
	}
}
