package services

import (
	"testing"

	"fidura/backend/internal/catalog"
)

var careRules = catalog.HomeCareConfig{
	HourOptions:        []int{2, 3, 4, 5, 6, 7, 8},
	DaysPerWeekOptions: []int{1, 2, 3, 4, 5, 6, 7},
	Packages:           []catalog.CarePackage{{ID: "package-a"}},
}

func TestHomeCareValidate(t *testing.T) {
	ongoing := HomeCare{Needs: []string{"companionship", "meals-hydration"}, Schedule: CareOngoing, DaysPerWeek: 3, HoursPerVisit: 4, ZIP: "92037"}
	for name, h := range map[string]HomeCare{
		"ongoing":               ongoing,
		"short-term":            {Needs: []string{"companionship"}, Schedule: CareShortTerm, DaysPerWeek: 2, HoursPerVisit: 3, ZIP: "92037"},
		"one-time":              {Needs: []string{"errands-appointments"}, Schedule: CareOneTime, HoursPerVisit: 2, ZIP: "92037"},
		"not sure":              {Needs: []string{"mobility-transfers"}, Schedule: CareNotSure, ZIP: "92037"},
		"with package interest": func() HomeCare { h := ongoing; h.PackageInterest = "package-a"; return h }(),
	} {
		if err := h.Validate(careRules); err != nil {
			t.Errorf("%s rejected: %v", name, err)
		}
	}

	for name, tc := range map[string]struct {
		h     HomeCare
		field string
	}{
		"no needs":              {func() HomeCare { h := ongoing; h.Needs = nil; return h }(), "needs"},
		"ongoing without days":  {func() HomeCare { h := ongoing; h.DaysPerWeek = 0; return h }(), "daysPerWeek"},
		"ongoing without hours": {func() HomeCare { h := ongoing; h.HoursPerVisit = 0; return h }(), "hoursPerVisit"},
		"one-time with days":    {HomeCare{Needs: []string{"companionship"}, Schedule: CareOneTime, DaysPerWeek: 3, HoursPerVisit: 2, ZIP: "92037"}, "daysPerWeek"},
		"not sure with hours":   {HomeCare{Needs: []string{"companionship"}, Schedule: CareNotSure, HoursPerVisit: 4, ZIP: "92037"}, "careSchedule"},
		"unknown package":       {func() HomeCare { h := ongoing; h.PackageInterest = "gold"; return h }(), "packageInterest"},
		"skilled nursing":       {func() HomeCare { h := ongoing; h.Needs = []string{"wound-care"}; return h }(), "needs"},
	} {
		t.Run(name, func(t *testing.T) {
			if got := fields(tc.h.Validate(careRules)); !got[tc.field] {
				t.Errorf("fields = %v, want %q", got, tc.field)
			}
		})
	}
}

func TestCareRecipientValidate(t *testing.T) {
	ok := CareRecipient{FirstName: " Mary ", LastName: "Smith", Relationship: "parent"}
	if err := ok.Validate(); err != nil || ok.FirstName != "Mary" {
		t.Fatalf("valid recipient: %v %+v", err, ok)
	}
	bad := CareRecipient{Relationship: "boss"}
	if got := fields(bad.Validate()); !got["firstName"] || !got["lastName"] || !got["relationship"] {
		t.Errorf("errors = %v", got)
	}
}
