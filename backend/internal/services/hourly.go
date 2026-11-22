package services

import (
	"strings"
	"unicode/utf8"
)

// Organization is the Home Organization questionnaire.
type Organization struct {
	Areas              []string
	Spaces             int // 5 means five or more
	Hours              int
	AdditionalServices []string
	ZIP                string
}

// Household is the Household Management questionnaire.
type Household struct {
	Tasks     []string
	Frequency string
	Hours     int
	Adults    int
	Children  int
	Pets      string
	ZIP       string
	Notes     string
}

// Concierge is the Concierge questionnaire.
type Concierge struct {
	Tasks     []string
	Frequency string
	Hours     int
	ZIP       string
	TimeOfDay string
	Notes     string
}

// ConciergeSpecialRequest is the task that needs Fidura's review first.
const ConciergeSpecialRequest = "other-special-request"

var (
	organizationAreas  = []string{"closets-wardrobes", "kitchen-pantry", "bedrooms", "living-spaces", "garage-storage", "home-office", "kids-rooms", "entire-home"}
	organizationExtras = []string{"donation-disposal", "organizing-products"}
	householdTasks     = []string{"laundry-linen", "grocery-errands", "meal-preparation", "scheduling-coordination", "vendor-maintenance", "general-assistance"}
	conciergeTasks     = []string{"grocery-stocking", "errands-personal", "gift-purchasing", "vendor-scheduling", "travel-planning", "pre-arrival-preparation", "transportation-accompaniment", "technology-assistance", ConciergeSpecialRequest}
)

// Validate checks the answers; allowedHours comes from the catalog.
func (o Organization) Validate(allowedHours func(int) bool) error {
	var v validator
	v.choices("areas", o.Areas, true, organizationAreas, "Choose at least one area.")
	v.intRange("spaces", o.Spaces, 1, 5)
	v.hours("hours", o.Hours, allowedHours)
	v.choices("additionalServices", o.AdditionalServices, false, organizationExtras, "")
	v.zip("zip", o.ZIP)
	return v.err()
}

// Validate checks the answers; allowedHours comes from the catalog.
func (h *Household) Validate(allowedHours func(int) bool) error {
	var v validator
	v.choices("tasks", h.Tasks, true, householdTasks, "Choose at least one thing we can help with.")
	v.oneOf("frequency", h.Frequency, FrequencyOneTime, FrequencyWeekly, FrequencyBiweekly, FrequencyMonthly, "custom")
	v.hours("hours", h.Hours, allowedHours)
	v.intRange("adults", h.Adults, 1, 6)
	v.intRange("children", h.Children, 0, 6)
	v.oneOf("pets", h.Pets, PetsNone, PetsOne, PetsMultiple)
	v.zip("zip", h.ZIP)
	v.notes("notes", &h.Notes)
	return v.err()
}

// Validate checks the answers; allowedHours comes from the catalog.
func (c *Concierge) Validate(allowedHours func(int) bool) error {
	var v validator
	v.choices("tasks", c.Tasks, true, conciergeTasks, "Choose at least one thing we can help with.")
	v.oneOf("frequency", c.Frequency, FrequencyOneTime, FrequencyWeekly, FrequencyBiweekly, "custom")
	v.hours("hours", c.Hours, allowedHours)
	v.zip("zip", c.ZIP)
	v.oneOf("timeOfDay", c.TimeOfDay, "morning", "afternoon", "evening", "flexible")
	v.notes("notes", &c.Notes)
	return v.err()
}

// NeedsReview reports whether a request must be reviewed before it's
// confirmed (a special request may be outside the standard scope).
func (c Concierge) NeedsReview() bool {
	for _, t := range c.Tasks {
		if t == ConciergeSpecialRequest {
			return true
		}
	}
	return false
}

// choices checks a multi-select: known values, no duplicates, and at least
// one when required.
func (v *validator) choices(field string, values []string, required bool, allowed []string, requiredMsg string) {
	if required && len(values) == 0 {
		v.add(field, requiredMsg)
		return
	}
	seen := map[string]bool{}
	for _, x := range values {
		known := false
		for _, a := range allowed {
			known = known || x == a
		}
		switch {
		case !known:
			v.add(field, "Choose from the listed options.")
			return
		case seen[x]:
			v.add(field, "Each option can be chosen once.")
			return
		}
		seen[x] = true
	}
}

func (v *validator) hours(field string, n int, allowed func(int) bool) {
	if !allowed(n) {
		v.add(field, "Choose one of the available visit lengths.")
	}
}

func (v *validator) notes(field string, s *string) {
	*s = strings.TrimSpace(*s)
	if utf8.RuneCountInString(*s) > 1000 {
		v.add(field, "Keep notes under 1000 characters.")
	}
}
