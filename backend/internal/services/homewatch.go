package services

// Home Watch plan kinds and the request that needs review.
const (
	HomeWatchOneTime        = "one-time"
	HomeWatchOngoing        = "ongoing"
	HomeWatchSpecialRequest = "other-special-request"
)

// HomeWatch is the Home Watch questionnaire.
type HomeWatch struct {
	VisitType          string
	Plan               string // one-time | ongoing
	OngoingPlan        string // set only for ongoing
	PropertyType       string
	SquareFootage      string
	ZIP                string
	AdditionalRequests []string // one-time only
	SpecialRequests    string   // one-time only
	Notes              string
}

var homeWatchRequests = []string{"mail-packages", "vendor-access", "photo-documentation", "plant-check", "pool-spa-check", HomeWatchSpecialRequest}

// Validate checks the answers. validPlan reports whether an ongoing plan ID exists.
func (h *HomeWatch) Validate(validPlan func(string) bool) error {
	var v validator
	v.oneOf("visitType", h.VisitType, "routine", "pre-arrival", "post-departure", "post-storm")
	v.oneOf("plan", h.Plan, HomeWatchOneTime, HomeWatchOngoing)
	v.oneOf("propertyType", h.PropertyType, "single-family", "townhouse", "condo", "estate-property")
	v.oneOf("squareFootage", h.SquareFootage, "under-1500", "1500-2500", "2500-3000", "3000-4000", "4000-6000", "over-6000")
	v.zip("zip", h.ZIP)
	v.notes("specialRequests", &h.SpecialRequests)
	v.notes("notes", &h.Notes)

	switch h.Plan {
	case HomeWatchOngoing:
		if !validPlan(h.OngoingPlan) {
			v.add("ongoingPlan", "Choose a Home Watch plan.")
		}
		// Ongoing plans include their benefits; one-time extras must not be submitted.
		if len(h.AdditionalRequests) > 0 || h.SpecialRequests != "" {
			v.add("additionalRequests", "Additional requests are only for one-time visits.")
		}
	case HomeWatchOneTime:
		if h.OngoingPlan != "" {
			v.add("ongoingPlan", "Plans are only for an Ongoing Plan.")
		}
		v.choices("additionalRequests", h.AdditionalRequests, false, homeWatchRequests, "")
	}
	return v.err()
}

// HasSpecialRequest reports a one-time "Other Special Request".
func (h HomeWatch) HasSpecialRequest() bool {
	for _, r := range h.AdditionalRequests {
		if r == HomeWatchSpecialRequest {
			return true
		}
	}
	return false
}
