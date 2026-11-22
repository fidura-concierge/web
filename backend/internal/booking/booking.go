// Package booking holds the booking rules that don't depend on a service's
// questionnaire: contact and address validation, consent, which status a
// booking gets, and idempotency hashing.
package booking

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"regexp"
	"strings"

	"fidura/backend/internal/services"
)

// Status values (match the API's BookingStatus).
const (
	Confirmed       = "confirmed"
	RequestReceived = "request-received"
)

// StatusFor decides whether a booking is confirmed straight away or recorded
// as a request that Fidura must review first. review comes from the service's
// own rules (e.g. a Concierge special request; Home Care always).
func StatusFor(review bool) string {
	if review {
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

// Validate trims and normalizes d in place and reports field errors using
// API paths (contact.email, address.street, consent.terms, ...).
func (d *Details) Validate() error {
	var v services.Validator
	v.Text("contact.fullName", &d.Contact.FullName, 100, "Enter your full name.")
	v.Text("contact.email", &d.Contact.Email, 254, "Enter your email address.")
	if d.Contact.Email != "" && !emailRE.MatchString(d.Contact.Email) {
		v.Add("contact.email", "Enter a valid email address.")
	}
	if phone, ok := NormalizePhone(d.Contact.Phone); ok {
		d.Contact.Phone = phone
	} else {
		v.Add("contact.phone", "Enter a 10-digit US phone number.")
	}

	v.Text("address.street", &d.Address.Street, 200, "Enter your street address.")
	v.Text("address.unit", &d.Address.Unit, 50, "")
	v.Text("address.city", &d.Address.City, 100, "Enter your city.")
	d.Address.State = strings.ToUpper(strings.TrimSpace(d.Address.State))
	if d.Address.State != d.ServiceState {
		v.Add("address.state", "We only serve addresses in "+d.ServiceState+".")
	}

	v.Text("notes", &d.Notes, services.MaxNotes, "")

	if !d.Terms {
		v.Add("consent.terms", "Please agree to the Service Terms and Cancellation Policy.")
	}
	if !d.PaymentAuth {
		v.Add("consent.paymentAuthorization", "Please authorize Fidura to save your payment method.")
	}
	return v.Err()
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
