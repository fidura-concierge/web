package services

import "fidura/backend/internal/catalog"

// Cleaning types, frequencies, pets and add-ons (values match the API enums).
const (
	CleaningStandard         = "standard"
	CleaningDeep             = "deep"
	CleaningMoveInOut        = "move-in-out"
	CleaningPostConstruction = "post-construction"

	FrequencyOneTime  = "one-time"
	FrequencyWeekly   = "weekly"
	FrequencyBiweekly = "biweekly"
	FrequencyMonthly  = "monthly"

	PetsNone     = "none"
	PetsOne      = "one"
	PetsMultiple = "multiple"

	AddOnInsideOven         = "inside-oven"
	AddOnInsideRefrigerator = "inside-refrigerator"
	AddOnInteriorWindows    = "interior-windows"
)

// Cleaning is the Cleaning questionnaire.
type Cleaning struct {
	Type          string
	Frequency     string
	SquareFeet    int
	HomeType      string
	Bedrooms      int
	FullBathrooms int
	HalfBathrooms int
	HomeLevels    int
	Pets          string
	ZIP           string
	RotatingDeep  bool
	AddOns        []string
}

// RotatingDeepEligible reports whether Rotating Deep Cleaning may be offered:
// only Standard Cleaning on a Weekly or Biweekly plan.
func RotatingDeepEligible(cleaningType, frequency string) bool {
	return cleaningType == CleaningStandard && (frequency == FrequencyWeekly || frequency == FrequencyBiweekly)
}

// Validate checks every field and the conditional rules.
func (c Cleaning) Validate(cfg catalog.CleaningConfig) error {
	var v Validator
	v.oneOf("cleaningType", c.Type, CleaningStandard, CleaningDeep, CleaningMoveInOut, CleaningPostConstruction)
	v.oneOf("frequency", c.Frequency, FrequencyOneTime, FrequencyWeekly, FrequencyBiweekly, FrequencyMonthly)
	v.intRange("squareFeet", c.SquareFeet, 300, 15000)
	v.oneOf("homeType", c.HomeType, "house", "townhouse", "condo", "apartment")
	v.intRange("bedrooms", c.Bedrooms, 0, 10)
	v.intRange("fullBathrooms", c.FullBathrooms, 1, 10)
	v.intRange("halfBathrooms", c.HalfBathrooms, 0, 5)
	v.intRange("homeLevels", c.HomeLevels, 1, 5)
	v.oneOf("pets", c.Pets, PetsNone, PetsOne, PetsMultiple)
	v.zip("zip", c.ZIP)

	if c.RotatingDeep && !RotatingDeepEligible(c.Type, c.Frequency) {
		v.Add("rotatingDeepCleaning", "Rotating Deep Cleaning is only available with Standard Cleaning on a Weekly or Biweekly plan.")
	}
	if len(c.AddOns) > 0 && !cfg.AddOnsEnabled {
		v.Add("addOns", "Add-ons aren't available.")
	} else {
		v.choices("addOns", c.AddOns, []string{AddOnInsideOven, AddOnInsideRefrigerator, AddOnInteriorWindows}, "")
	}
	return v.Err()
}
