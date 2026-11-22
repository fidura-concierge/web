package services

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

// HomeCareRules are the catalog checks Validate needs.
type HomeCareRules struct {
	AllowsHours func(int) bool
	AllowsDays  func(int) bool
	HasPackage  func(string) bool
}

// Validate checks the answers and which schedule fields apply.
func (h HomeCare) Validate(r HomeCareRules) error {
	var v validator
	v.choices("needs", h.Needs, true, careNeeds, "Choose at least one kind of help.")
	v.oneOf("careSchedule", h.Schedule, CareOneTime, CareShortTerm, CareOngoing, CareNotSure)
	v.zip("zip", h.ZIP)
	if h.PackageInterest != "" && !r.HasPackage(h.PackageInterest) {
		v.add("packageInterest", "Choose one of the listed packages.")
	}

	switch h.Schedule {
	case CareShortTerm, CareOngoing:
		if !r.AllowsDays(h.DaysPerWeek) {
			v.add("daysPerWeek", "Choose how many days per week.")
		}
		if !r.AllowsHours(h.HoursPerVisit) {
			v.add("hoursPerVisit", "Choose the hours per visit.")
		}
	case CareOneTime:
		if h.DaysPerWeek != 0 {
			v.add("daysPerWeek", "Days per week only apply to short-term or ongoing care.")
		}
		if !r.AllowsHours(h.HoursPerVisit) {
			v.add("hoursPerVisit", "Choose the hours per visit.")
		}
	case CareNotSure:
		if h.DaysPerWeek != 0 || h.HoursPerVisit != 0 {
			v.add("careSchedule", "Leave the schedule to the assessment when you're not sure yet.")
		}
	}
	return v.err()
}

// CareRecipient is the person receiving care (checkout).
type CareRecipient struct {
	FirstName    string `json:"firstName"`
	LastName     string `json:"lastName"`
	Relationship string `json:"relationship"`
}

// Validate trims and checks the recipient; paths are relative to careRecipient.
func (c *CareRecipient) Validate() []FieldError {
	var v validator
	for _, f := range []struct {
		field, label string
		s            *string
	}{{"firstName", "first name", &c.FirstName}, {"lastName", "last name", &c.LastName}} {
		v.notes(f.field, f.s) // trims and caps length
		if *f.s == "" {
			v.add(f.field, "Enter the care recipient's "+f.label+".")
		}
	}
	v.oneOf("relationship", c.Relationship, "parent", "spouse", "myself", "relative", "client", "other")
	return v.fields
}
