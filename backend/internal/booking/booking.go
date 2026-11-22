// Package booking holds the booking rules that don't depend on a service's
// questionnaire: contact and address validation, consent, which status a
// booking gets, and idempotency hashing.
package booking

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"fidura/backend/internal/catalog"
	"fidura/backend/internal/services"
)

// Status values (match the API's BookingStatus).
const (
	Confirmed       = "confirmed"
	RequestReceived = "request-received"
)

// StatusFor decides whether a booking is confirmed straight away or recorded
// as a request that Fidura must review first. review is set by the service's
// own rules (e.g. a Concierge special request).
func StatusFor(slug catalog.Slug, review bool) string {
	if review || slug == catalog.HomeCare {
		// Home Care always needs an assessment and caregiver match first.
		return RequestReceived
	}
	return Confirmed
}

// Contact is the customer's contact details.
type Contact struct {
	FullName string `json:"fullName"`
	Email    string `json:"email"`
	Phone    string `json:"phone"` // E.164 after Normalize
}

// Address is the service address.
type Address struct {
	Street string `json:"street"`
	Unit   string `json:"unit,omitempty"`
	City   string `json:"city"`
	State  string `json:"state"`
	ZIP    string `json:"zip"`
}

// Details is everything a checkout adds on top of the answers.
type Details struct {
	Contact      Contact
	Address      Address
	Notes        string
	Terms        bool
	PaymentAuth  bool
	ServiceState string // the service area's state, from the catalog
}

var (
	emailRE  = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)
	nonDigit = regexp.MustCompile(`\D`)
)

// NormalizePhone turns a US number in any common format into E.164.
func NormalizePhone(s string) (string, bool) {
	d := nonDigit.ReplaceAllString(s, "")
	if len(d) == 11 && d[0] == '1' {
		d = d[1:]
	}
	if len(d) != 10 || d[0] < '2' {
		return "", false
	}
	return "+1" + d, true
}

// Validate trims and normalizes d in place and returns field errors using
// API paths (contact.email, address.street, consent.terms, ...).
func (d *Details) Validate() []services.FieldError {
	var errs []services.FieldError
	add := func(field, msg string) { errs = append(errs, services.FieldError{Field: field, Message: msg}) }
	text := func(field string, s *string, required bool, maxLen int, label string) {
		*s = strings.TrimSpace(*s)
		switch {
		case required && *s == "":
			add(field, "Enter your "+label+".")
		case utf8.RuneCountInString(*s) > maxLen:
			add(field, "Keep this under "+strconv.Itoa(maxLen)+" characters.")
		}
	}

	text("contact.fullName", &d.Contact.FullName, true, 100, "full name")
	text("contact.email", &d.Contact.Email, true, 254, "email address")
	if d.Contact.Email != "" && !emailRE.MatchString(d.Contact.Email) {
		add("contact.email", "Enter a valid email address.")
	}
	if phone, ok := NormalizePhone(d.Contact.Phone); ok {
		d.Contact.Phone = phone
	} else {
		add("contact.phone", "Enter a 10-digit US phone number.")
	}

	text("address.street", &d.Address.Street, true, 200, "street address")
	text("address.unit", &d.Address.Unit, false, 50, "apartment or unit")
	text("address.city", &d.Address.City, true, 100, "city")
	d.Address.State = strings.ToUpper(strings.TrimSpace(d.Address.State))
	if d.Address.State != d.ServiceState {
		add("address.state", "We only serve addresses in "+d.ServiceState+".")
	}

	text("notes", &d.Notes, false, 1000, "notes")

	if !d.Terms {
		add("consent.terms", "Please agree to the Service Terms and Cancellation Policy.")
	}
	if !d.PaymentAuth {
		add("consent.paymentAuthorization", "Please authorize Fidura to save your payment method.")
	}
	return errs
}

// RequestHash fingerprints a request body so an idempotency key reused for a
// different request can be detected.
func RequestHash(body any) (string, error) {
	b, err := json.Marshal(body)
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:]), nil
}
