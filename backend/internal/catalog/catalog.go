// Package catalog loads the service catalog: which services exist, their
// public options, and the (demo) business numbers behind prices.
//
// The default catalog is embedded from catalog.yaml so the binary is
// self-contained; CATALOG_PATH can point at a different file.
package catalog

import (
	"bytes"
	_ "embed"
	"errors"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"go.yaml.in/yaml/v3"
)

//go:embed catalog.yaml
var embedded []byte

// Slug identifies a service. Values match the API's ServiceSlug enum.
type Slug string

// The six services, in the canonical order used by the API.
const (
	Cleaning            Slug = "cleaning"
	HomeOrganization    Slug = "home-organization"
	HouseholdManagement Slug = "household-management"
	HomeCare            Slug = "home-care"
	HomeWatch           Slug = "home-watch"
	Concierge           Slug = "concierge"
)

// Slugs lists every service in canonical order.
var Slugs = []Slug{Cleaning, HomeOrganization, HouseholdManagement, HomeCare, HomeWatch, Concierge}

// Catalog is the validated, in-memory catalog.
type Catalog struct {
	Timezone     string       `yaml:"timezone"`
	Contact      Contact      `yaml:"contact"`
	ServiceArea  ServiceArea  `yaml:"serviceArea"`
	Availability Availability `yaml:"availability"`
	Services     Services     `yaml:"services"`

	location *time.Location
}

// Contact holds Fidura's public contact details.
type Contact struct {
	// Phone in E.164 form, or empty when not configured.
	Phone string `yaml:"phone"`
}

// ServiceArea lists the ZIP codes Fidura serves.
type ServiceArea struct {
	// State is the two-letter state every served address is in.
	State string `yaml:"state"`
	// ZIPPrefixes are leading digits of served ZIP codes, e.g. "920".
	ZIPPrefixes []string `yaml:"zipPrefixes"`
}

// Availability describes when appointments can start.
type Availability struct {
	// Windows are daily arrival windows, local time, e.g. 09:00–12:00.
	Windows []Window `yaml:"windows"`
	// LeadTimeHours is the minimum notice before a window starts.
	LeadTimeHours int `yaml:"leadTimeHours"`
	// HorizonDays is how far ahead windows can be booked.
	HorizonDays int `yaml:"horizonDays"`
	// ClosedWeekdays lists days without appointments, e.g. ["sunday"].
	ClosedWeekdays []string `yaml:"closedWeekdays"`

	closed map[time.Weekday]bool
}

// Window is a daily arrival window in local "HH:MM" times.
type Window struct {
	Start string `yaml:"start"`
	End   string `yaml:"end"`

	startMin, endMin int
}

// Bounds returns the window's start and end as minutes after midnight.
func (w Window) Bounds() (start, end int) { return w.startMin, w.endMin }

// Closed reports whether no appointments are offered on a weekday.
func (a *Availability) Closed(d time.Weekday) bool { return a.closed[d] }

// Services holds per-service configuration.
type Services struct {
	Cleaning            CleaningConfig  `yaml:"cleaning"`
	HomeOrganization    HourlyConfig    `yaml:"home-organization"`
	HouseholdManagement HourlyConfig    `yaml:"household-management"`
	HomeCare            HomeCareConfig  `yaml:"home-care"`
	HomeWatch           HomeWatchConfig `yaml:"home-watch"`
	Concierge           HourlyConfig    `yaml:"concierge"`
}

// Service is configuration shared by every service.
type Service struct {
	Bookable bool `yaml:"bookable"`
	// CapacityPerSlot is how many bookings one arrival window can take.
	CapacityPerSlot int `yaml:"capacityPerSlot"`
	// EstimateRange turns a price into the questionnaire's range.
	EstimateRange Range `yaml:"estimateRange"`
}

// Range multipliers: low ≤ 1 ≤ high.
type Range struct {
	Low  float64 `yaml:"low"`
	High float64 `yaml:"high"`
}

// Get returns the shared configuration of a service.
func (s *Services) Get(slug Slug) (Service, bool) {
	switch slug {
	case Cleaning:
		return s.Cleaning.Service, true
	case HomeOrganization:
		return s.HomeOrganization.Service, true
	case HouseholdManagement:
		return s.HouseholdManagement.Service, true
	case HomeCare:
		return s.HomeCare.Service, true
	case HomeWatch:
		return s.HomeWatch.Service, true
	case Concierge:
		return s.Concierge.Service, true
	}
	return Service{}, false
}

// Location is the time zone appointments are scheduled in.
func (c *Catalog) Location() *time.Location { return c.location }

// ValidZIP reports whether zip is a 5-digit ZIP code.
func ValidZIP(zip string) bool { return zipRE.MatchString(zip) }

// ServesZIP reports whether a 5-digit ZIP code is inside the service area.
func (c *Catalog) ServesZIP(zip string) bool {
	if !ValidZIP(zip) {
		return false
	}
	for _, p := range c.ServiceArea.ZIPPrefixes {
		if strings.HasPrefix(zip, p) {
			return true
		}
	}
	return false
}

var (
	zipRE       = regexp.MustCompile(`^\d{5}$`)
	zipPrefixRE = regexp.MustCompile(`^\d{1,5}$`)
	e164RE      = regexp.MustCompile(`^\+[1-9]\d{6,14}$`)
	hhmmRE      = regexp.MustCompile(`^([01]\d|2[0-3]):([0-5]\d)$`)
	stateRE     = regexp.MustCompile(`^[A-Z]{2}$`)
)

// Load reads the catalog from path, or the embedded catalog when path is "".
func Load(path string) (*Catalog, error) {
	data := embedded
	if path != "" {
		b, err := os.ReadFile(path)
		if err != nil {
			return nil, fmt.Errorf("read catalog: %w", err)
		}
		data = b
	}
	return Parse(data)
}

// Parse decodes and validates catalog YAML. Unknown keys are errors, so typos
// in the file fail loudly at startup.
func Parse(data []byte) (*Catalog, error) {
	var c Catalog
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true)
	if err := dec.Decode(&c); err != nil {
		return nil, fmt.Errorf("decode catalog: %w", err)
	}
	if err := c.validate(); err != nil {
		return nil, fmt.Errorf("invalid catalog: %w", err)
	}
	return &c, nil
}

func (c *Catalog) validate() error {
	var errs []error
	add := func(format string, args ...any) { errs = append(errs, fmt.Errorf(format, args...)) }

	loc, err := time.LoadLocation(c.Timezone)
	if err != nil || c.Timezone == "" {
		add("timezone %q is not a valid IANA zone", c.Timezone)
	}
	c.location = loc

	if c.Contact.Phone != "" && !e164RE.MatchString(c.Contact.Phone) {
		add("contact.phone %q must be E.164, e.g. +18585550100", c.Contact.Phone)
	}

	if !stateRE.MatchString(c.ServiceArea.State) {
		add("serviceArea.state %q must be a two-letter code", c.ServiceArea.State)
	}
	if len(c.ServiceArea.ZIPPrefixes) == 0 {
		add("serviceArea.zipPrefixes must not be empty")
	}
	for _, p := range c.ServiceArea.ZIPPrefixes {
		if !zipPrefixRE.MatchString(p) {
			add("serviceArea.zipPrefixes: %q is not 1-5 digits", p)
		}
	}

	errs = append(errs, c.Availability.validate()...)

	for _, slug := range Slugs {
		svc, _ := c.Services.Get(slug)
		errs = append(errs, svc.validate("services."+string(slug))...)
	}
	errs = append(errs, c.Services.Cleaning.validate()...)
	errs = append(errs, c.Services.HomeOrganization.validate("services.home-organization")...)
	errs = append(errs, c.Services.HouseholdManagement.validate("services.household-management")...)
	errs = append(errs, c.Services.Concierge.validate("services.concierge")...)
	errs = append(errs, c.Services.HomeWatch.validate()...)
	errs = append(errs, c.Services.HomeCare.validate()...)

	return errors.Join(errs...)
}

func (a *Availability) validate() []error {
	var errs []error
	if len(a.Windows) == 0 {
		errs = append(errs, errors.New("availability.windows must not be empty"))
	}
	for i := range a.Windows {
		w := &a.Windows[i]
		s, okS := parseHHMM(w.Start)
		e, okE := parseHHMM(w.End)
		if !okS || !okE || e <= s {
			errs = append(errs, fmt.Errorf("availability.windows[%d]: want HH:MM start before end, got %q-%q", i, w.Start, w.End))
		}
		w.startMin, w.endMin = s, e
	}
	if a.LeadTimeHours < 0 {
		errs = append(errs, errors.New("availability.leadTimeHours must be ≥ 0"))
	}
	if a.HorizonDays < 1 {
		errs = append(errs, errors.New("availability.horizonDays must be ≥ 1"))
	}
	a.closed = map[time.Weekday]bool{}
	for _, name := range a.ClosedWeekdays {
		d, ok := weekdays[strings.ToLower(name)]
		if !ok {
			errs = append(errs, fmt.Errorf("availability.closedWeekdays: unknown day %q", name))
		}
		a.closed[d] = true
	}
	return errs
}

func (s Service) validate(path string) []error {
	var errs []error
	if s.CapacityPerSlot < 1 {
		errs = append(errs, fmt.Errorf("%s.capacityPerSlot must be ≥ 1", path))
	}
	if r := s.EstimateRange; !(r.Low > 0 && r.Low <= 1 && r.High >= 1) {
		errs = append(errs, fmt.Errorf("%s.estimateRange: want 0 < low ≤ 1 ≤ high, got %v-%v", path, r.Low, r.High))
	}
	return errs
}

var weekdays = map[string]time.Weekday{
	"sunday": time.Sunday, "monday": time.Monday, "tuesday": time.Tuesday, "wednesday": time.Wednesday,
	"thursday": time.Thursday, "friday": time.Friday, "saturday": time.Saturday,
}

func parseHHMM(s string) (int, bool) {
	m := hhmmRE.FindStringSubmatch(s)
	if m == nil {
		return 0, false
	}
	h, _ := strconv.Atoi(m[1])
	m2, _ := strconv.Atoi(m[2])
	return h*60 + m2, true
}

// requireKeys reports keys missing from m.
func requireKeys[V any](path string, m map[string]V, keys ...string) []error {
	var errs []error
	for _, k := range keys {
		if _, ok := m[k]; !ok {
			errs = append(errs, fmt.Errorf("%s: missing %q", path, k))
		}
	}
	return errs
}
