package services

import "fidura/backend/internal/catalog"

// Care schedules.
const (
	CareOneTime   = "one-time"
	CareShortTerm = "short-term"
	CareOngoing   = "ongoing"
	CareNotSure   = "not-sure"
)

// HomeCare is the Home Care & Senior Support questionnaire.
type HomeCare struct {
	Needs           []string
	Schedule        string
	DaysPerWeek     int // short-term and ongoing only; 0 otherwise
	HoursPerVisit   int // 0 for not-sure
	PackageInterest string
	ZIP             string
}

var careNeeds = []string{"companionship", "meals-hydration", "bathing-dressing", "mobility-transfers", "medication-reminders", "errands-appointments"}

// Validate checks the answers and which schedule fields apply.
func (h HomeCare) Validate(cfg catalog.HomeCareConfig) error {
	var v Validator
	v.choices("needs", h.Needs, careNeeds, "Choose at least one kind of help.")
	v.oneOf("careSchedule", h.Schedule, CareOneTime, CareShortTerm, CareOngoing, CareNotSure)
	v.zip("zip", h.ZIP)
	if h.PackageInterest != "" && !cfg.HasPackage(h.PackageInterest) {
		v.Add("packageInterest", "Choose one of the listed packages.")
	}

	switch h.Schedule {
	case CareShortTerm, CareOngoing:
		if !cfg.AllowsDays(h.DaysPerWeek) {
			v.Add("daysPerWeek", "Choose how many days per week.")
		}
		if !cfg.AllowsHours(h.HoursPerVisit) {
			v.Add("hoursPerVisit", "Choose the hours per visit.")
		}
	case CareOneTime:
		if h.DaysPerWeek != 0 {
			v.Add("daysPerWeek", "Days per week only apply to short-term or ongoing care.")
		}
		if !cfg.AllowsHours(h.HoursPerVisit) {
			v.Add("hoursPerVisit", "Choose the hours per visit.")
		}
	case CareNotSure:
		if h.DaysPerWeek != 0 || h.HoursPerVisit != 0 {
			v.Add("careSchedule", "Leave the schedule to the assessment when you're not sure yet.")
		}
	}
	return v.Err()
}

// NeedsReview is always true: Home Care starts with an assessment and a
// caregiver match before anything is confirmed.
func (HomeCare) NeedsReview() bool { return true }

// CareRecipient is the person receiving care (checkout).
type CareRecipient struct {
	FirstName    string `json:"firstName"`
	LastName     string `json:"lastName"`
	Relationship string `json:"relationship"`
}

// Validate trims and checks the recipient; paths are relative to careRecipient.
func (c *CareRecipient) Validate() error {
	var v Validator
	v.Text("firstName", &c.FirstName, 100, "Enter the care recipient's first name.")
	v.Text("lastName", &c.LastName, 100, "Enter the care recipient's last name.")
	v.oneOf("relationship", c.Relationship, "parent", "spouse", "myself", "relative", "client", "other")
	return v.Err()
}
