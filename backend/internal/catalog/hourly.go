package catalog

import (
	"fmt"
	"slices"
)

// HourlyConfig configures a service priced by booked hours (Home
// Organization, Household Management, Concierge).
//
//	price = hourlyRate × hours + visitFee   (whole dollars)
//
// Selected areas/tasks never change the rate.
type HourlyConfig struct {
	Service     `yaml:",inline"`
	HourlyRate  int   `yaml:"hourlyRate"`
	VisitFee    int   `yaml:"visitFee"`
	HourOptions []int `yaml:"hourOptions"`
}

// MinimumHours is the shortest bookable visit.
func (h HourlyConfig) MinimumHours() int {
	if len(h.HourOptions) == 0 {
		return 0
	}
	return h.HourOptions[0]
}

// AllowsHours reports whether n is a bookable visit length.
func (h HourlyConfig) AllowsHours(n int) bool { return slices.Contains(h.HourOptions, n) }

func (h HourlyConfig) validate(path string) []error {
	var errs []error
	if h.HourlyRate <= 0 || h.VisitFee < 0 {
		errs = append(errs, fmt.Errorf("%s: hourlyRate must be positive and visitFee ≥ 0", path))
	}
	if len(h.HourOptions) == 0 {
		errs = append(errs, fmt.Errorf("%s.hourOptions must not be empty", path))
	}
	for i, n := range h.HourOptions {
		if n <= 0 || n > 12 || (i > 0 && n <= h.HourOptions[i-1]) {
			errs = append(errs, fmt.Errorf("%s.hourOptions must be ascending whole hours between 1 and 12", path))
			break
		}
	}
	return errs
}
