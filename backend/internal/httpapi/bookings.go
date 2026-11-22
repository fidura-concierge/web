package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	openapi_types "github.com/oapi-codegen/runtime/types"

	"fidura/backend/internal/availability"
	"fidura/backend/internal/booking"
	"fidura/backend/internal/calendar"
	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
	"fidura/backend/internal/store"
)

// BookingStore persists bookings (implemented by store.Store).
type BookingStore interface {
	CreateBooking(ctx context.Context, nb store.NewBooking, capacity int) (store.Booking, bool, error)
	GetBooking(ctx context.Context, id uuid.UUID) (store.Booking, error)
}

// CreateBooking validates the checkout, re-prices the answers, checks the
// slot, and stores the booking. A price different from what the customer saw
// is rejected with the current quote so they can accept it.
func (s *Server) CreateBooking(ctx context.Context, req CreateBookingRequestObject) (CreateBookingResponseObject, error) {
	body := req.Body
	if body == nil {
		return nil, BadRequest("missing body")
	}
	key := strings.TrimSpace(req.Params.IdempotencyKey)
	if len(key) < 8 || len(key) > 100 {
		return nil, BadRequest("Idempotency-Key must be 8-100 characters")
	}

	details := booking.Details{
		Contact:      booking.Contact{FullName: body.Contact.FullName, Email: body.Contact.Email, Phone: body.Contact.Phone},
		Address:      booking.Address{Street: body.Address.Street, Unit: deref(body.Address.Unit), City: body.Address.City, State: body.Address.State},
		Notes:        deref(body.Notes),
		Terms:        body.Consent.Terms,
		PaymentAuth:  body.Consent.PaymentAuthorization,
		ServiceState: s.catalog.ServiceArea.State,
	}
	if fieldErrs := details.Validate(); len(fieldErrs) > 0 {
		return nil, validationProblem("", &services.ValidationError{Fields: fieldErrs})
	}

	p, err := s.priceAnswers(body.Answers)
	if err != nil {
		return nil, err
	}
	careRecipient, err := checkCareRecipient(p.slug, body.CareRecipient)
	if err != nil {
		return nil, err
	}
	slot, err := s.planner.Find(ctx, p.slug, body.SlotStart)
	if err != nil {
		return nil, slotProblem("slotStart", err)
	}
	quote := quoteToAPI(p.quote, true)
	if p.quote.AmountCents != body.ExpectedAmountCents {
		return nil, &Error{
			Status: http.StatusConflict,
			Code:   "price_changed",
			Title:  "The price has changed",
			Detail: "Please review the updated price before confirming.",
			Quote:  &quote,
		}
	}

	details.Address.ZIP = p.zip
	hash, err := booking.RequestHash(body)
	if err != nil {
		return nil, err
	}
	answers, err := json.Marshal(body.Answers)
	if err != nil {
		return nil, err
	}
	nb := store.NewBooking{
		Service:          string(p.slug),
		Status:           booking.StatusFor(p.slug, p.review),
		Answers:          answers,
		Quote:            mustJSON(quote),
		AppointmentStart: slot.Start,
		AppointmentEnd:   slot.End,
		Timezone:         s.catalog.Timezone,
		Address:          mustJSON(details.Address),
		Contact:          mustJSON(details.Contact),
		CareRecipient:    careRecipient,
		Notes:            details.Notes,
		IdempotencyKey:   key,
		RequestHash:      hash,
	}
	svc, _ := s.catalog.Services.Get(p.slug)
	stored, created, err := s.bookings.CreateBooking(ctx, nb, svc.CapacityPerSlot)
	switch {
	case errors.Is(err, store.ErrSlotFull):
		return nil, slotProblem("slotStart", availability.ErrFull)
	case errors.Is(err, store.ErrIdempotencyConflict):
		return nil, &Error{Status: http.StatusConflict, Code: "idempotency_conflict",
			Title: "This checkout was already submitted with different details"}
	case err != nil:
		return nil, err
	}

	out, err := bookingToAPI(stored, s.catalog.Location())
	if err != nil {
		return nil, err
	}
	if !created {
		return CreateBooking200JSONResponse(out), nil
	}
	return CreateBooking201JSONResponse(out), nil
}

// GetBooking returns a booking by ID.
//
// PoC note: the random booking ID in the URL is the only access control.
func (s *Server) GetBooking(ctx context.Context, req GetBookingRequestObject) (GetBookingResponseObject, error) {
	b, err := s.loadBooking(ctx, req.BookingId)
	if err != nil {
		return nil, err
	}
	out, err := bookingToAPI(b, s.catalog.Location())
	if err != nil {
		return nil, err
	}
	return GetBooking200JSONResponse(out), nil
}

// GetBookingCalendar returns an .ics file for a confirmed booking.
func (s *Server) GetBookingCalendar(ctx context.Context, req GetBookingCalendarRequestObject) (GetBookingCalendarResponseObject, error) {
	b, err := s.loadBooking(ctx, req.BookingId)
	if err != nil {
		return nil, err
	}
	if b.Status != booking.Confirmed {
		return nil, &Error{Status: http.StatusConflict, Code: "not_confirmed",
			Title: "Only confirmed bookings can be added to a calendar"}
	}
	var q Quote
	var addr booking.Address
	if err := json.Unmarshal(b.Quote, &q); err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b.Address, &addr); err != nil {
		return nil, err
	}
	loc := s.catalog.Location()
	window := fmt.Sprintf("%s – %s", b.AppointmentStart.In(loc).Format("3:04 PM"), b.AppointmentEnd.In(loc).Format("3:04 PM"))
	ics := calendar.ICS(calendar.Event{
		UID:         b.ID.String() + "@fidura",
		Summary:     "Fidura " + serviceName(catalog.Slug(b.Service)),
		Description: fmt.Sprintf("Booking %s. Arrival window %s.", b.Reference, window),
		Location:    formatAddress(addr),
		Start:       b.AppointmentStart,
		End:         b.AppointmentStart.Add(time.Duration(q.DurationMinutes) * time.Minute),
		Created:     b.CreatedAt,
	})
	return GetBookingCalendar200TextcalendarResponse{Body: bytes.NewReader(ics), ContentLength: int64(len(ics))}, nil
}

func (s *Server) loadBooking(ctx context.Context, id openapi_types.UUID) (store.Booking, error) {
	b, err := s.bookings.GetBooking(ctx, uuid.UUID(id))
	if errors.Is(err, store.ErrNotFound) {
		return store.Booking{}, NotFound("booking_not_found", "No booking with that ID.")
	}
	return b, err
}

// bookingToAPI converts a stored booking; times are shown in loc.
func bookingToAPI(b store.Booking, loc *time.Location) (Booking, error) {
	out := Booking{
		Id:        openapi_types.UUID(b.ID),
		Reference: b.Reference,
		Status:    BookingStatus(b.Status),
		Service:   ServiceSlug(b.Service),
		Slot:      BookedSlot{Start: b.AppointmentStart.In(loc), End: b.AppointmentEnd.In(loc)},
		Timezone:  b.Timezone,
		CreatedAt: b.CreatedAt,
	}
	if b.Notes != "" {
		notes := b.Notes
		out.Notes = &notes
	}
	if len(b.CareRecipient) > 0 {
		var cr CareRecipient
		if err := json.Unmarshal(b.CareRecipient, &cr); err != nil {
			return Booking{}, err
		}
		out.CareRecipient = &cr
	}
	for _, f := range []struct {
		raw []byte
		dst any
	}{
		{b.Answers, &out.Answers},
		{b.Quote, &out.Quote},
		{b.Address, &out.Address},
		{b.Contact, &out.Contact},
	} {
		if err := json.Unmarshal(f.raw, f.dst); err != nil {
			return Booking{}, fmt.Errorf("decode stored booking %s: %w", b.ID, err)
		}
	}
	return out, nil
}

// checkCareRecipient requires a care recipient for Home Care and rejects one
// elsewhere; it returns the stored JSON (nil when absent).
func checkCareRecipient(slug catalog.Slug, in *CareRecipient) (json.RawMessage, error) {
	if slug != catalog.HomeCare {
		if in != nil {
			return nil, Invalid([]FieldError{{Field: "careRecipient", Message: "Care recipient details are only for Home Care."}})
		}
		return nil, nil
	}
	if in == nil {
		in = &CareRecipient{}
	}
	cr := services.CareRecipient{FirstName: in.FirstName, LastName: in.LastName, Relationship: string(in.Relationship)}
	if errs := cr.Validate(); len(errs) > 0 {
		return nil, validationProblem("careRecipient.", &services.ValidationError{Fields: errs})
	}
	return mustJSON(cr), nil
}

func mustJSON(v any) json.RawMessage {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err) // only plain structs are marshaled here
	}
	return b
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func formatAddress(a booking.Address) string {
	street := a.Street
	if a.Unit != "" {
		street += " " + a.Unit
	}
	return fmt.Sprintf("%s, %s, %s %s", street, a.City, a.State, a.ZIP)
}

func serviceName(slug catalog.Slug) string {
	switch slug {
	case catalog.Cleaning:
		return "Cleaning"
	case catalog.HomeOrganization:
		return "Home Organization"
	case catalog.HouseholdManagement:
		return "Household Management"
	case catalog.HomeCare:
		return "Home Care"
	case catalog.HomeWatch:
		return "Home Watch"
	case catalog.Concierge:
		return "Concierge"
	}
	return string(slug)
}
