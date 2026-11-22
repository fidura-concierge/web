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
	Timezone    string      `yaml:"timezone"`
	Contact     Contact     `yaml:"contact"`
	ServiceArea ServiceArea `yaml:"serviceArea"`
	Services    Services    `yaml:"services"`

	location *time.Location
}

// Contact holds Fidura's public contact details.
type Contact struct {
	// Phone in E.164 form, or empty when not configured.
	Phone string `yaml:"phone"`
}

// ServiceArea lists the ZIP codes Fidura serves.
type ServiceArea struct {
	// ZIPPrefixes are leading digits of served ZIP codes, e.g. "920".
	ZIPPrefixes []string `yaml:"zipPrefixes"`
}

// Services holds per-service configuration.
type Services struct {
	Cleaning            Service `yaml:"cleaning"`
	HomeOrganization    Service `yaml:"home-organization"`
	HouseholdManagement Service `yaml:"household-management"`
	HomeCare            Service `yaml:"home-care"`
	HomeWatch           Service `yaml:"home-watch"`
	Concierge           Service `yaml:"concierge"`
}

// Service is configuration shared by every service.
type Service struct {
	Bookable bool `yaml:"bookable"`
}

// Get returns the shared configuration of a service.
func (s *Services) Get(slug Slug) (Service, bool) {
	switch slug {
	case Cleaning:
		return s.Cleaning, true
	case HomeOrganization:
		return s.HomeOrganization, true
	case HouseholdManagement:
		return s.HouseholdManagement, true
	case HomeCare:
		return s.HomeCare, true
	case HomeWatch:
		return s.HomeWatch, true
	case Concierge:
		return s.Concierge, true
	}
	return Service{}, false
}

// Location is the time zone appointments are scheduled in.
func (c *Catalog) Location() *time.Location { return c.location }

// ServesZIP reports whether a 5-digit ZIP code is inside the service area.
func (c *Catalog) ServesZIP(zip string) bool {
	if !zipRE.MatchString(zip) {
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

	loc, err := time.LoadLocation(c.Timezone)
	if err != nil || c.Timezone == "" {
		errs = append(errs, fmt.Errorf("timezone %q is not a valid IANA zone", c.Timezone))
	}
	c.location = loc

	if c.Contact.Phone != "" && !e164RE.MatchString(c.Contact.Phone) {
		errs = append(errs, fmt.Errorf("contact.phone %q must be E.164, e.g. +18585550100", c.Contact.Phone))
	}

	if len(c.ServiceArea.ZIPPrefixes) == 0 {
		errs = append(errs, errors.New("serviceArea.zipPrefixes must not be empty"))
	}
	for _, p := range c.ServiceArea.ZIPPrefixes {
		if !zipPrefixRE.MatchString(p) {
			errs = append(errs, fmt.Errorf("serviceArea.zipPrefixes: %q is not 1-5 digits", p))
		}
	}

	return errors.Join(errs...)
}
