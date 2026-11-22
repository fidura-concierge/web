package services

import (
	"errors"
	"testing"

	"fidura/backend/internal/catalog"
)

var addOnsOn = catalog.CleaningConfig{AddOnsEnabled: true}

func validCleaning() Cleaning {
	return Cleaning{
		Type: CleaningStandard, Frequency: FrequencyBiweekly, SquareFeet: 2000, HomeType: "house",
		Bedrooms: 3, FullBathrooms: 2, HalfBathrooms: 0, HomeLevels: 2, Pets: PetsNone, ZIP: "92067",
	}
}

func fields(err error) map[string]bool {
	out := map[string]bool{}
	var v *ValidationError
	if errors.As(err, &v) {
		for _, f := range v.Fields {
			out[f.Field] = true
		}
	}
	return out
}

func TestRotatingDeepEligible(t *testing.T) {
	for _, tc := range []struct {
		typ, freq string
		want      bool
	}{
		{CleaningStandard, FrequencyWeekly, true},
		{CleaningStandard, FrequencyBiweekly, true},
		{CleaningStandard, FrequencyOneTime, false},
		{CleaningStandard, FrequencyMonthly, false},
		{CleaningDeep, FrequencyWeekly, false},
		{CleaningMoveInOut, FrequencyBiweekly, false},
		{CleaningPostConstruction, FrequencyWeekly, false},
	} {
		if got := RotatingDeepEligible(tc.typ, tc.freq); got != tc.want {
			t.Errorf("RotatingDeepEligible(%s, %s) = %v", tc.typ, tc.freq, got)
		}
	}
}

func TestCleaningValidate(t *testing.T) {
	if err := validCleaning().Validate(addOnsOn); err != nil {
		t.Fatalf("valid answers rejected: %v", err)
	}

	cases := map[string]struct {
		mutate        func(*Cleaning)
		addOnsEnabled bool
		wantField     string
	}{
		"rotating deep on monthly":   {func(c *Cleaning) { c.Frequency = FrequencyMonthly; c.RotatingDeep = true }, true, "rotatingDeepCleaning"},
		"rotating deep on deep type": {func(c *Cleaning) { c.Type = CleaningDeep; c.RotatingDeep = true }, true, "rotatingDeepCleaning"},
		"add-ons while disabled":     {func(c *Cleaning) { c.AddOns = []string{AddOnInsideOven} }, false, "addOns"},
		"duplicate add-on":           {func(c *Cleaning) { c.AddOns = []string{AddOnInsideOven, AddOnInsideOven} }, true, "addOns"},
		"unknown add-on":             {func(c *Cleaning) { c.AddOns = []string{"garage"} }, true, "addOns"},
		"unknown type":               {func(c *Cleaning) { c.Type = "" }, true, "cleaningType"},
		"tiny home":                  {func(c *Cleaning) { c.SquareFeet = 10 }, true, "squareFeet"},
		"no bathrooms":               {func(c *Cleaning) { c.FullBathrooms = 0 }, true, "fullBathrooms"},
		"bad zip":                    {func(c *Cleaning) { c.ZIP = "9206" }, true, "zip"},
		"unknown pets":               {func(c *Cleaning) { c.Pets = "lots" }, true, "pets"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			c := validCleaning()
			tc.mutate(&c)
			if got := fields(c.Validate(catalog.CleaningConfig{AddOnsEnabled: tc.addOnsEnabled})); !got[tc.wantField] {
				t.Errorf("fields = %v, want %q", got, tc.wantField)
			}
		})
	}

	ok := validCleaning()
	ok.RotatingDeep = true
	ok.AddOns = []string{AddOnInsideOven, AddOnInteriorWindows}
	if err := ok.Validate(addOnsOn); err != nil {
		t.Errorf("rotating deep + add-ons on standard biweekly rejected: %v", err)
	}
}
