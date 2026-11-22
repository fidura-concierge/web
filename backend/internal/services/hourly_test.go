package services

import (
	"testing"

	"fidura/backend/internal/catalog"
)

var threeToEight = catalog.HourlyConfig{HourOptions: []int{3, 4, 5, 6, 7, 8}}

func TestOrganizationValidate(t *testing.T) {
	ok := Organization{Areas: []string{"closets-wardrobes", "kitchen-pantry"}, Spaces: 3, Hours: 3, ZIP: "92037"}
	if err := ok.Validate(threeToEight); err != nil {
		t.Fatalf("valid answers rejected: %v", err)
	}
	for name, tc := range map[string]struct {
		mutate func(*Organization)
		field  string
	}{
		"no areas":       {func(o *Organization) { o.Areas = nil }, "areas"},
		"unknown area":   {func(o *Organization) { o.Areas = []string{"attic"} }, "areas"},
		"duplicate area": {func(o *Organization) { o.Areas = []string{"bedrooms", "bedrooms"} }, "areas"},
		"under minimum":  {func(o *Organization) { o.Hours = 2 }, "hours"},
		"six spaces":     {func(o *Organization) { o.Spaces = 6 }, "spaces"},
		"unknown extra":  {func(o *Organization) { o.AdditionalServices = []string{"painting"} }, "additionalServices"},
	} {
		t.Run(name, func(t *testing.T) {
			o := ok
			tc.mutate(&o)
			if got := fields(o.Validate(threeToEight)); !got[tc.field] {
				t.Errorf("fields = %v, want %q", got, tc.field)
			}
		})
	}
}

func TestHouseholdValidate(t *testing.T) {
	h := Household{Tasks: []string{"laundry-linen"}, Frequency: "custom", Hours: 3, Adults: 2, Children: 0, Pets: PetsNone, ZIP: "92037", Notes: "  side door  "}
	if err := h.Validate(threeToEight); err != nil {
		t.Fatalf("valid answers rejected: %v", err)
	}
	if h.Notes != "side door" {
		t.Errorf("notes not trimmed: %q", h.Notes)
	}
	bad := Household{Frequency: "daily", Hours: 9, Adults: 0, Children: 7, Pets: "x", ZIP: "1", Notes: string(make([]rune, 1001))}
	got := fields(bad.Validate(threeToEight))
	for _, f := range []string{"tasks", "frequency", "hours", "adults", "children", "pets", "zip", "notes"} {
		if !got[f] {
			t.Errorf("missing error for %s (got %v)", f, got)
		}
	}
}

func TestConcierge(t *testing.T) {
	oneToSix := catalog.HourlyConfig{HourOptions: []int{1, 2, 3, 4, 5, 6}}
	c := Concierge{Tasks: []string{"errands-personal", "vendor-scheduling"}, Frequency: FrequencyOneTime, Hours: 2, ZIP: "92037", TimeOfDay: "morning"}
	if err := c.Validate(oneToSix); err != nil {
		t.Fatalf("valid answers rejected: %v", err)
	}
	if c.NeedsReview() {
		t.Error("standard tasks shouldn't need review")
	}
	c.Tasks = append(c.Tasks, ConciergeSpecialRequest)
	if !c.NeedsReview() {
		t.Error("a special request needs review")
	}
	c.Frequency, c.TimeOfDay = "monthly", "midnight" // monthly isn't offered for concierge
	got := fields(c.Validate(oneToSix))
	if !got["frequency"] || !got["timeOfDay"] {
		t.Errorf("fields = %v", got)
	}
}
