package catalog

import "fmt"

// CleaningConfig configures the Cleaning service.
type CleaningConfig struct {
	Service `yaml:",inline"`
	// AddOnsEnabled gates the Optional Add-Ons section (open decision D01).
	AddOnsEnabled bool            `yaml:"addOnsEnabled"`
	Pricing       CleaningPricing `yaml:"pricing"`
}

// CleaningPricing is the demo price model (whole dollars):
//
//	price = base[type]
//	      + (squareFeet − reference) / 100 × perHundredSqFt
//	      + (bedrooms − reference) × perBedroom
//	      + (fullBathrooms − reference) × perFullBathroom
//	      + halfBathrooms × perHalfBathroom
//	      + (homeLevels − 1) × perExtraLevel
//	      + pets[pets]
//
// floored at half the base, discounted by frequencyDiscount, then plus
// rotatingDeepPerVisit and add-ons, rounded to $5.
type CleaningPricing struct {
	Reference struct {
		SquareFeet    int `yaml:"squareFeet"`
		Bedrooms      int `yaml:"bedrooms"`
		FullBathrooms int `yaml:"fullBathrooms"`
	} `yaml:"reference"`
	Base                 map[string]int     `yaml:"base"`
	PerHundredSqFt       int                `yaml:"perHundredSqFt"`
	PerBedroom           int                `yaml:"perBedroom"`
	PerFullBathroom      int                `yaml:"perFullBathroom"`
	PerHalfBathroom      int                `yaml:"perHalfBathroom"`
	PerExtraLevel        int                `yaml:"perExtraLevel"`
	Pets                 map[string]int     `yaml:"pets"`
	FrequencyDiscount    map[string]float64 `yaml:"frequencyDiscount"`
	RotatingDeepPerVisit int                `yaml:"rotatingDeepPerVisit"`
	AddOns               map[string]int     `yaml:"addOns"`
	// HourlyEquivalent converts the pre-discount price into a visit length.
	HourlyEquivalent int `yaml:"hourlyEquivalent"`
}

func (c CleaningConfig) validate() []error {
	const path = "services.cleaning.pricing"
	p := c.Pricing
	var errs []error
	errs = append(errs, requireKeys(path+".base", p.Base, "standard", "deep", "move-in-out", "post-construction")...)
	errs = append(errs, requireKeys(path+".pets", p.Pets, "none", "one", "multiple")...)
	errs = append(errs, requireKeys(path+".frequencyDiscount", p.FrequencyDiscount, "one-time", "weekly", "biweekly", "monthly")...)
	errs = append(errs, requireKeys(path+".addOns", p.AddOns, "inside-oven", "inside-refrigerator", "interior-windows")...)
	for k, d := range p.FrequencyDiscount {
		if d < 0 || d >= 1 {
			errs = append(errs, fmt.Errorf("%s.frequencyDiscount.%s: want 0 ≤ d < 1, got %v", path, k, d))
		}
	}
	if p.Reference.SquareFeet <= 0 || p.HourlyEquivalent <= 0 {
		errs = append(errs, fmt.Errorf("%s: reference.squareFeet and hourlyEquivalent must be positive", path))
	}
	return errs
}
