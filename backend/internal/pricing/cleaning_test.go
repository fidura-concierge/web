package pricing

import (
	"testing"

	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

func demoCleaning(t *testing.T) catalog.CleaningConfig {
	t.Helper()
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	return cat.Services.Cleaning
}

// The mockup's sample: Standard, Biweekly, 2,000 sq ft, 3 bd / 2 full / 0 half,
// 2 levels, no pets → estimate $200–$240, final $235.
func mockupSample() services.Cleaning {
	return services.Cleaning{
		Type: services.CleaningStandard, Frequency: services.FrequencyBiweekly, SquareFeet: 2000,
		HomeType: "house", Bedrooms: 3, FullBathrooms: 2, HalfBathrooms: 0, HomeLevels: 2,
		Pets: services.PetsNone, ZIP: "92067",
	}
}

func TestCleaningReproducesMockup(t *testing.T) {
	q := Cleaning(mockupSample(), demoCleaning(t))
	if q.AmountCents != 23500 || q.LowCents != 20000 || q.HighCents != 24000 {
		t.Fatalf("amount/low/high = %d/%d/%d, want 23500/20000/24000", q.AmountCents, q.LowCents, q.HighCents)
	}
	if q.CheckoutKind != Final || q.Period != PerVisit || q.Timing != AfterService || q.DueTodayCents != 0 {
		t.Errorf("quote = %+v", q)
	}
	if q.DurationMinutes != 180 {
		t.Errorf("duration = %d, want 180", q.DurationMinutes)
	}
}

func TestCleaningAdjustments(t *testing.T) {
	cfg := demoCleaning(t)
	base := Cleaning(mockupSample(), cfg).AmountCents

	rot := mockupSample()
	rot.RotatingDeep = true
	if got := Cleaning(rot, cfg).AmountCents - base; got != 2500 {
		t.Errorf("rotating deep adds %d cents, want 2500", got)
	}

	addOns := mockupSample()
	addOns.AddOns = []string{services.AddOnInsideOven, services.AddOnInteriorWindows}
	if got := Cleaning(addOns, cfg).AmountCents - base; got != 8000 {
		t.Errorf("oven + windows add %d cents, want 8000", got)
	}

	once := mockupSample()
	once.Frequency = services.FrequencyOneTime
	q := Cleaning(once, cfg)
	if q.Period != OneTime || q.AmountCents <= base {
		t.Errorf("one-time: period=%s amount=%d (biweekly %d)", q.Period, q.AmountCents, base)
	}

	deep := mockupSample()
	deep.Type = services.CleaningDeep
	if Cleaning(deep, cfg).AmountCents <= base {
		t.Error("deep cleaning should cost more than standard")
	}

	studio := mockupSample()
	studio.SquareFeet, studio.Bedrooms, studio.FullBathrooms, studio.HomeLevels = 300, 0, 1, 1
	if got := Cleaning(studio, cfg); got.AmountCents <= 0 || got.AmountCents%500 != 0 || got.DurationMinutes < 120 {
		t.Errorf("studio quote = %+v", got)
	}
}
