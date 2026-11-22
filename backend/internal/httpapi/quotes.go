package httpapi

import (
	"context"
	"errors"
	"net/http"

	"fidura/backend/internal/availability"
	"fidura/backend/internal/catalog"
	"fidura/backend/internal/pricing"
	"fidura/backend/internal/services"
)

// priced is a validated, priced set of answers.
type priced struct {
	slug  catalog.Slug
	zip   string
	quote pricing.Quote
	// review means Fidura must review the request before confirming it.
	review bool
}

// priceAnswers validates answers against the service rules and the service
// area, then prices them. Field paths in errors are prefixed with "answers.".
func (s *Server) priceAnswers(a ServiceAnswers) (priced, error) {
	disc, err := a.Discriminator()
	if err != nil {
		return priced{}, Invalid([]FieldError{{Field: "answers.service", Message: "Choose a service."}})
	}

	var (
		slug   catalog.Slug
		zip    string
		price  func() pricing.Quote
		vErr   error
		review bool
	)
	svcs := &s.catalog.Services
	switch catalog.Slug(disc) {
	case catalog.Cleaning:
		ca, err := a.AsCleaningAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		c := cleaningFromAPI(ca)
		cfg := s.catalog.Services.Cleaning
		slug, zip, vErr = catalog.Cleaning, c.ZIP, c.Validate(cfg.AddOnsEnabled)
		price = func() pricing.Quote { return pricing.Cleaning(c, cfg) }
	case catalog.HomeOrganization:
		oa, err := a.AsHomeOrganizationAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		o := organizationFromAPI(oa)
		cfg := svcs.HomeOrganization
		slug, zip, vErr = catalog.HomeOrganization, o.ZIP, o.Validate(cfg.AllowsHours)
		price = func() pricing.Quote { return pricing.Hourly(o.Hours, true, cfg) }
	case catalog.HouseholdManagement:
		ha, err := a.AsHouseholdManagementAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		h := householdFromAPI(ha)
		cfg := svcs.HouseholdManagement
		slug, zip, vErr = catalog.HouseholdManagement, h.ZIP, h.Validate(cfg.AllowsHours)
		price = func() pricing.Quote { return pricing.Hourly(h.Hours, h.Frequency == services.FrequencyOneTime, cfg) }
	case catalog.Concierge:
		ca, err := a.AsConciergeAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		c := conciergeFromAPI(ca)
		cfg := svcs.Concierge
		slug, zip, vErr, review = catalog.Concierge, c.ZIP, c.Validate(cfg.AllowsHours), c.NeedsReview()
		price = func() pricing.Quote { return pricing.Hourly(c.Hours, c.Frequency == services.FrequencyOneTime, cfg) }
	case catalog.HomeWatch:
		wa, err := a.AsHomeWatchAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		h := homeWatchFromAPI(wa)
		cfg := svcs.HomeWatch
		validPlan := func(id string) bool { _, ok := cfg.Plan(id); return ok }
		slug, zip, vErr = catalog.HomeWatch, h.ZIP, h.Validate(validPlan)
		if plan, ok := cfg.Plan(h.OngoingPlan); ok && h.Plan == services.HomeWatchOngoing {
			review = plan.RequiresReview
		}
		review = review || h.HasSpecialRequest()
		price = func() pricing.Quote { return pricing.HomeWatch(h, cfg) }
	case catalog.HomeCare:
		ca, err := a.AsHomeCareAnswers()
		if err != nil {
			return priced{}, BadRequest("answers: " + err.Error())
		}
		h := homeCareFromAPI(ca)
		cfg := svcs.HomeCare
		slug, zip, review = catalog.HomeCare, h.ZIP, true // always reviewed: assessment + caregiver match
		vErr = h.Validate(services.HomeCareRules{AllowsHours: cfg.AllowsHours, AllowsDays: cfg.AllowsDays, HasPackage: cfg.HasPackage})
		price = func() pricing.Quote { return pricing.HomeCare(h, cfg) }
	default:
		return priced{}, Invalid([]FieldError{{Field: "answers.service", Message: "This service can't be priced online yet."}})
	}

	if vErr != nil {
		return priced{}, validationProblem("answers.", vErr)
	}
	if svc, _ := s.catalog.Services.Get(slug); !svc.Bookable {
		return priced{}, &Error{Status: http.StatusUnprocessableEntity, Code: "service_unavailable",
			Title: "This service can't be booked online right now"}
	}
	if !s.catalog.ServesZIP(zip) {
		return priced{}, zipNotServed("answers.zip")
	}
	return priced{slug: slug, zip: zip, quote: price(), review: review}, nil
}

// CreateQuote prices answers: a range without a slot, an amount with one.
func (s *Server) CreateQuote(ctx context.Context, req CreateQuoteRequestObject) (CreateQuoteResponseObject, error) {
	if req.Body == nil {
		return nil, BadRequest("missing body")
	}
	p, err := s.priceAnswers(req.Body.Answers)
	if err != nil {
		return nil, err
	}
	if req.Body.SlotStart != nil {
		if _, err := s.planner.Find(ctx, p.slug, *req.Body.SlotStart); err != nil {
			return nil, slotProblem("slotStart", err)
		}
	}
	return CreateQuote200JSONResponse(quoteToAPI(p.quote, req.Body.SlotStart != nil)), nil
}

func quoteToAPI(q pricing.Quote, withSlot bool) Quote {
	out := Quote{
		Period:          BillingPeriod(q.Period),
		PaymentTiming:   PaymentTiming(q.Timing),
		DueTodayCents:   q.DueTodayCents,
		DurationMinutes: q.DurationMinutes,
	}
	if q.StartingAt {
		out.StartingAt = &q.StartingAt
	}
	if q.AssessmentRequired {
		out.AssessmentRequired = &q.AssessmentRequired
	}
	if withSlot {
		amount := q.AmountCents
		out.Kind = QuoteKind(q.CheckoutKind)
		out.AmountCents = &amount
	} else {
		out.Kind = QuoteKindEstimate
		out.Range = &PriceRange{LowCents: q.LowCents, HighCents: q.HighCents}
	}
	return out
}

func cleaningFromAPI(a CleaningAnswers) services.Cleaning {
	addOns := make([]string, len(a.AddOns))
	for i, x := range a.AddOns {
		addOns[i] = string(x)
	}
	return services.Cleaning{
		Type:          string(a.CleaningType),
		Frequency:     string(a.Frequency),
		SquareFeet:    a.SquareFeet,
		HomeType:      string(a.HomeType),
		Bedrooms:      a.Bedrooms,
		FullBathrooms: a.FullBathrooms,
		HalfBathrooms: a.HalfBathrooms,
		HomeLevels:    a.HomeLevels,
		Pets:          string(a.Pets),
		ZIP:           a.Zip,
		RotatingDeep:  a.RotatingDeepCleaning,
		AddOns:        addOns,
	}
}

func organizationFromAPI(a HomeOrganizationAnswers) services.Organization {
	return services.Organization{
		Areas:              strs(a.Areas),
		Spaces:             a.Spaces,
		Hours:              a.Hours,
		AdditionalServices: strs(a.AdditionalServices),
		ZIP:                a.Zip,
	}
}

func householdFromAPI(a HouseholdManagementAnswers) services.Household {
	return services.Household{
		Tasks:     strs(a.Tasks),
		Frequency: string(a.Frequency),
		Hours:     a.Hours,
		Adults:    a.Adults,
		Children:  a.Children,
		Pets:      string(a.Pets),
		ZIP:       a.Zip,
		Notes:     deref(a.Notes),
	}
}

func conciergeFromAPI(a ConciergeAnswers) services.Concierge {
	return services.Concierge{
		Tasks:     strs(a.Tasks),
		Frequency: string(a.Frequency),
		Hours:     a.Hours,
		ZIP:       a.Zip,
		TimeOfDay: string(a.TimeOfDay),
		Notes:     deref(a.Notes),
	}
}

func homeWatchFromAPI(a HomeWatchAnswers) services.HomeWatch {
	h := services.HomeWatch{
		VisitType:          string(a.VisitType),
		Plan:               string(a.Plan),
		PropertyType:       string(a.PropertyType),
		SquareFootage:      string(a.SquareFootage),
		ZIP:                a.Zip,
		AdditionalRequests: strs(a.AdditionalRequests),
		SpecialRequests:    deref(a.SpecialRequests),
		Notes:              deref(a.Notes),
	}
	if a.OngoingPlan != nil {
		h.OngoingPlan = string(*a.OngoingPlan)
	}
	return h
}

func homeCareFromAPI(a HomeCareAnswers) services.HomeCare {
	h := services.HomeCare{
		Needs:    strs(a.Needs),
		Schedule: string(a.CareSchedule),
		ZIP:      a.Zip,
	}
	if a.DaysPerWeek != nil {
		h.DaysPerWeek = *a.DaysPerWeek
	}
	if a.HoursPerVisit != nil {
		h.HoursPerVisit = *a.HoursPerVisit
	}
	if a.PackageInterest != nil {
		h.PackageInterest = string(*a.PackageInterest)
	}
	return h
}

// strs converts a slice of string-based enum values.
func strs[T ~string](xs []T) []string {
	out := make([]string, len(xs))
	for i, x := range xs {
		out[i] = string(x)
	}
	return out
}

// validationProblem converts a services.ValidationError into a 422.
func validationProblem(prefix string, err error) error {
	var v *services.ValidationError
	if !errors.As(err, &v) {
		return err
	}
	fields := make([]FieldError, len(v.Fields))
	for i, f := range v.Fields {
		fields[i] = FieldError{Field: prefix + f.Field, Message: f.Message}
	}
	return Invalid(fields)
}

func zipNotServed(field string) *Error {
	return &Error{
		Status: http.StatusUnprocessableEntity,
		Code:   "zip_not_served",
		Title:  "Outside our service area",
		Fields: []FieldError{{Field: field, Message: "We don't serve this ZIP code yet."}},
	}
}

func slotProblem(field string, err error) error {
	var code, msg string
	switch {
	case errors.Is(err, availability.ErrUnknownSlot):
		code, msg = "slot_unknown", "Choose one of the available arrival windows."
	case errors.Is(err, availability.ErrTooSoon):
		code, msg = "slot_too_soon", "That arrival window is too soon. Please choose a later one."
	case errors.Is(err, availability.ErrFull):
		code, msg = "slot_full", "That arrival window was just booked. Please choose another."
	default:
		return err
	}
	return &Error{
		Status: http.StatusUnprocessableEntity,
		Code:   code,
		Title:  "Arrival window unavailable",
		Fields: []FieldError{{Field: field, Message: msg}},
	}
}
