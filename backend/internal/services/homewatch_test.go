package services

import (
	"testing"

	"fidura/backend/internal/catalog"
)

func TestHomeWatchValidate(t *testing.T) {
	plans := catalog.HomeWatchConfig{Plans: []catalog.HomeWatchPlan{{ID: "essential"}, {ID: "estate", RequiresReview: true}}}
	oneTime := HomeWatch{VisitType: "routine", Plan: HomeWatchOneTime, PropertyType: "single-family", SquareFootage: "2500-3000", ZIP: "92037", AdditionalRequests: []string{"mail-packages"}}
	if err := oneTime.Validate(plans); err != nil {
		t.Fatalf("valid one-time rejected: %v", err)
	}
	ongoing := oneTime
	ongoing.Plan, ongoing.OngoingPlan, ongoing.AdditionalRequests = HomeWatchOngoing, "essential", nil
	if err := ongoing.Validate(plans); err != nil {
		t.Fatalf("valid ongoing rejected: %v", err)
	}

	for name, tc := range map[string]struct {
		h     HomeWatch
		field string
	}{
		"ongoing without plan":  {func() HomeWatch { h := ongoing; h.OngoingPlan = ""; return h }(), "ongoingPlan"},
		"ongoing with extras":   {func() HomeWatch { h := ongoing; h.AdditionalRequests = []string{"plant-check"}; return h }(), "additionalRequests"},
		"ongoing with special":  {func() HomeWatch { h := ongoing; h.SpecialRequests = "water plants"; return h }(), "additionalRequests"},
		"one-time with a plan":  {func() HomeWatch { h := oneTime; h.OngoingPlan = "essential"; return h }(), "ongoingPlan"},
		"monthly is not a plan": {func() HomeWatch { h := oneTime; h.Plan = "monthly"; return h }(), "plan"},
		"unknown request":       {func() HomeWatch { h := oneTime; h.AdditionalRequests = []string{"garage"}; return h }(), "additionalRequests"},
	} {
		t.Run(name, func(t *testing.T) {
			h := tc.h
			if got := fields(h.Validate(plans)); !got[tc.field] {
				t.Errorf("fields = %v, want %q", got, tc.field)
			}
		})
	}

	special := oneTime
	special.AdditionalRequests = []string{HomeWatchSpecialRequest}
	estate := ongoing
	estate.OngoingPlan = "estate"
	if !special.NeedsReview(plans) || !estate.NeedsReview(plans) || oneTime.NeedsReview(plans) || ongoing.NeedsReview(plans) {
		t.Error("NeedsReview wrong")
	}
}
