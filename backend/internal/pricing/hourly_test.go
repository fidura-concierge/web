package pricing

import (
	"testing"

	"fidura/backend/internal/catalog"
)

// Mockup samples: Organization 3 h → $285–$325 / $310; Household Management
// 3 h weekly → $200–$230 / $220; Concierge 2 h one-time → $170–$190 / $185.
func TestHourlyReproducesMockups(t *testing.T) {
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	s := cat.Services
	for name, tc := range map[string]struct {
		cfg               catalog.HourlyConfig
		hours             int
		oneTime           bool
		amount, low, high int64
		period            Period
	}{
		"organization": {s.HomeOrganization, 3, true, 31000, 28500, 32500, OneTime},
		"household":    {s.HouseholdManagement, 3, false, 22000, 20000, 23000, PerVisit},
		"concierge":    {s.Concierge, 2, true, 18500, 17000, 19000, OneTime},
	} {
		t.Run(name, func(t *testing.T) {
			q := Hourly(tc.hours, tc.oneTime, tc.cfg)
			if q.AmountCents != tc.amount || q.LowCents != tc.low || q.HighCents != tc.high {
				t.Errorf("amount/low/high = %d/%d/%d, want %d/%d/%d", q.AmountCents, q.LowCents, q.HighCents, tc.amount, tc.low, tc.high)
			}
			if q.CheckoutKind != Estimate || q.Period != tc.period || q.DurationMinutes != tc.hours*60 || q.Timing != AfterService {
				t.Errorf("quote = %+v", q)
			}
		})
	}

	if a, b := Hourly(4, false, s.HouseholdManagement), Hourly(3, false, s.HouseholdManagement); a.AmountCents-b.AmountCents != 6500 {
		t.Errorf("one more hour should add the hourly rate: %d vs %d", a.AmountCents, b.AmountCents)
	}
}
