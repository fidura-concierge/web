package services

import (
	"slices"

	"fidura/backend/internal/catalog"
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

// Validate checks the answers against the rules and the catalog's hour options.
func (o Organization) Validate(cfg catalog.HourlyConfig) error {
	var v Validator
	v.choices("areas", o.Areas, organizationAreas, "Choose at least one area.")
	v.intRange("spaces", o.Spaces, 1, 5)
	v.hours("hours", o.Hours, cfg)
	v.choices("additionalServices", o.AdditionalServices, organizationExtras, "")
	v.zip("zip", o.ZIP)
	return v.Err()
}

// Validate checks the answers against the rules and the catalog's hour options.
func (h *Household) Validate(cfg catalog.HourlyConfig) error {
	var v Validator
	v.choices("tasks", h.Tasks, householdTasks, "Choose at least one thing we can help with.")
	v.oneOf("frequency", h.Frequency, FrequencyOneTime, FrequencyWeekly, FrequencyBiweekly, FrequencyMonthly, "custom")
	v.hours("hours", h.Hours, cfg)
	v.intRange("adults", h.Adults, 1, 6)
	v.intRange("children", h.Children, 0, 6)
	v.oneOf("pets", h.Pets, PetsNone, PetsOne, PetsMultiple)
	v.zip("zip", h.ZIP)
	v.notes("notes", &h.Notes)
	return v.Err()
}

// Validate checks the answers against the rules and the catalog's hour options.
func (c *Concierge) Validate(cfg catalog.HourlyConfig) error {
	var v Validator
	v.choices("tasks", c.Tasks, conciergeTasks, "Choose at least one thing we can help with.")
	v.oneOf("frequency", c.Frequency, FrequencyOneTime, FrequencyWeekly, FrequencyBiweekly, "custom")
	v.hours("hours", c.Hours, cfg)
	v.zip("zip", c.ZIP)
	v.oneOf("timeOfDay", c.TimeOfDay, "morning", "afternoon", "evening", "flexible")
	v.notes("notes", &c.Notes)
	return v.Err()
}

// NeedsReview reports whether a request must be reviewed before it's
// confirmed (a special request may be outside the standard scope).
func (c Concierge) NeedsReview() bool { return slices.Contains(c.Tasks, ConciergeSpecialRequest) }

func (v *Validator) hours(field string, n int, cfg catalog.HourlyConfig) {
	if !cfg.AllowsHours(n) {
		v.Add(field, "Choose one of the available visit lengths.")
	}
}
