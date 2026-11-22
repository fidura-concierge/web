package catalog

import (
	"fmt"
	"slices"
)

// HomeCareConfig configures Home Care & Senior Support. Prices are
// preliminary: needs, an assessment and caregiver availability can change the
// proposal.
type HomeCareConfig struct {
	Service            `yaml:",inline"`
	HourlyRate         int           `yaml:"hourlyRate"`
	HourOptions        []int         `yaml:"hourOptions"`
	DaysPerWeekOptions []int         `yaml:"daysPerWeekOptions"`
	AssessmentMinutes  int           `yaml:"assessmentMinutes"`
	Packages           []CarePackage `yaml:"packages"`
}

// CarePackage is one of the four optional care packages.
type CarePackage struct {
	ID          string `yaml:"id"`
	Name        string `yaml:"name"`
	Summary     string `yaml:"summary"`
	Placeholder bool   `yaml:"placeholder"`
}

// AllowsHours reports whether n is a bookable visit length.
func (h HomeCareConfig) AllowsHours(n int) bool { return slices.Contains(h.HourOptions, n) }

// AllowsDays reports whether n days per week is offered.
func (h HomeCareConfig) AllowsDays(n int) bool { return slices.Contains(h.DaysPerWeekOptions, n) }

// HasPackage reports whether id is a known package.
func (h HomeCareConfig) HasPackage(id string) bool {
	return slices.ContainsFunc(h.Packages, func(p CarePackage) bool { return p.ID == id })
}

func (h HomeCareConfig) validate() []error {
	const path = "services.home-care"
	var errs []error
	if h.HourlyRate <= 0 || h.AssessmentMinutes <= 0 || len(h.HourOptions) == 0 || len(h.DaysPerWeekOptions) == 0 {
		errs = append(errs, fmt.Errorf("%s: hourlyRate, assessmentMinutes, hourOptions and daysPerWeekOptions are required", path))
	}
	if len(h.Packages) != 4 {
		errs = append(errs, fmt.Errorf("%s.packages: want exactly four packages, got %d", path, len(h.Packages)))
	}
	for _, p := range h.Packages {
		if p.ID == "" || p.Name == "" {
			errs = append(errs, fmt.Errorf("%s.packages: each package needs an id and a name", path))
			break
		}
	}
	return errs
}
