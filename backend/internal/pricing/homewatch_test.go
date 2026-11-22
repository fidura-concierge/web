package pricing

import (
	"testing"

	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

func TestHomeWatch(t *testing.T) {
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	cfg := cat.Services.HomeWatch
	base := services.HomeWatch{VisitType: "routine", Plan: services.HomeWatchOneTime}

	// Mockup: routine one-time check → $85–$110, then $100, paid after the visit.
	q := HomeWatch(base, cfg)
	if q.AmountCents != 10000 || q.LowCents != 8500 || q.HighCents != 11000 || q.CheckoutKind != Final ||
		q.Period != OneTime || q.Timing != AfterService || q.DueTodayCents != 0 {
		t.Errorf("one-time = %+v", q)
	}

	storm := base
	storm.VisitType = "post-storm"
	if HomeWatch(storm, cfg).AmountCents != 12500 {
		t.Error("post-storm visit should use its own price")
	}

	ongoing := base
	ongoing.Plan, ongoing.OngoingPlan = services.HomeWatchOngoing, "essential"
	q = HomeWatch(ongoing, cfg)
	if q.AmountCents != 13900 || q.Period != PerMonth || q.Timing != InAdvance || q.DueTodayCents != 13900 ||
		q.CheckoutKind != Final || q.LowCents != q.HighCents {
		t.Errorf("essential plan = %+v", q)
	}

	ongoing.OngoingPlan = "estate"
	if q := HomeWatch(ongoing, cfg); q.CheckoutKind != Estimate || q.AmountCents != 67500 || !q.StartingAt {
		t.Errorf("estate (from-price) = %+v", q)
	}
}
