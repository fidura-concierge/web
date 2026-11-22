package httpapi

import (
	"context"
	"regexp"
	"time"

	openapi_types "github.com/oapi-codegen/runtime/types"

	"fidura/backend/internal/catalog"
)

var zipRE = regexp.MustCompile(`^\d{5}$`)

// GetAvailability lists arrival windows for a service at a ZIP code.
func (s *Server) GetAvailability(ctx context.Context, req GetAvailabilityRequestObject) (GetAvailabilityResponseObject, error) {
	p := req.Params
	if !p.Service.Valid() {
		return nil, Invalid([]FieldError{{Field: "service", Message: "Unknown service."}})
	}
	if !zipRE.MatchString(p.Zip) {
		return nil, Invalid([]FieldError{{Field: "zip", Message: "Enter a 5-digit ZIP code."}})
	}
	if !s.catalog.ServesZIP(p.Zip) {
		return nil, zipNotServed("zip")
	}

	days := 14
	if p.Days != nil {
		if *p.Days < 1 || *p.Days > 31 {
			return nil, Invalid([]FieldError{{Field: "days", Message: "Enter a number from 1 to 31."}})
		}
		days = *p.Days
	}

	from := s.planner.Today()
	if p.From != nil {
		y, m, d := p.From.Date()
		if f := time.Date(y, m, d, 0, 0, 0, 0, s.catalog.Location()); f.After(from) {
			from = f
		}
	}

	result, err := s.planner.Days(ctx, catalog.Slug(p.Service), from, days)
	if err != nil {
		return nil, err
	}
	out := Availability{Timezone: s.catalog.Timezone, Days: make([]AvailabilityDay, len(result))}
	for i, d := range result {
		slots := make([]Slot, len(d.Slots))
		for j, sl := range d.Slots {
			slots[j] = Slot{Start: sl.Start, End: sl.End, Available: sl.Available}
		}
		out.Days[i] = AvailabilityDay{Date: openapi_types.Date{Time: d.Date}, Slots: slots}
	}
	return GetAvailability200JSONResponse(out), nil
}
