package booking

import (
	"errors"
	"slices"
	"testing"

	"fidura/backend/internal/services"
)

func TestNormalizePhone(t *testing.T) {
	for in, want := range map[string]string{
		"(858) 555-0100":  "+18585550100",
		"858.555.0100":    "+18585550100",
		"+1 858 555 0100": "+18585550100",
		"18585550100":     "+18585550100",
		"555-0100":        "",
		"(058) 555-0100":  "",
		"":                "",
	} {
		got, ok := NormalizePhone(in)
		if got != want || ok != (want != "") {
			t.Errorf("NormalizePhone(%q) = %q, %v; want %q", in, got, ok, want)
		}
	}
}

func validDetails() Details {
	return Details{
		Contact:      Contact{FullName: "  Jane Smith ", Email: "jane@example.com", Phone: "(858) 555-0100"},
		Address:      Address{Street: "1234 Example Drive", City: "San Diego", State: "ca"},
		Terms:        true,
		PaymentAuth:  true,
		ServiceState: "CA",
	}
}

func TestDetailsValidate(t *testing.T) {
	d := validDetails()
	if err := d.Validate(); err != nil {
		t.Fatalf("valid details rejected: %v", err)
	}
	if d.Contact.FullName != "Jane Smith" || d.Contact.Phone != "+18585550100" || d.Address.State != "CA" {
		t.Errorf("not normalized: %+v", d)
	}

	cases := map[string]struct {
		mutate func(*Details)
		field  string
	}{
		"no name":       {func(d *Details) { d.Contact.FullName = " " }, "contact.fullName"},
		"bad email":     {func(d *Details) { d.Contact.Email = "jane@" }, "contact.email"},
		"bad phone":     {func(d *Details) { d.Contact.Phone = "123" }, "contact.phone"},
		"no street":     {func(d *Details) { d.Address.Street = "" }, "address.street"},
		"no city":       {func(d *Details) { d.Address.City = "" }, "address.city"},
		"other state":   {func(d *Details) { d.Address.State = "NV" }, "address.state"},
		"no terms":      {func(d *Details) { d.Terms = false }, "consent.terms"},
		"no payment ok": {func(d *Details) { d.PaymentAuth = false }, "consent.paymentAuthorization"},
		"long notes":    {func(d *Details) { d.Notes = string(make([]byte, 1001)) }, "notes"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			d := validDetails()
			tc.mutate(&d)
			var v *services.ValidationError
			if !errors.As(d.Validate(), &v) || !slices.ContainsFunc(v.Fields, func(f services.FieldError) bool { return f.Field == tc.field }) {
				t.Errorf("no error for %s", tc.field)
			}
		})
	}
}

func TestStatusFor(t *testing.T) {
	if StatusFor(false) != Confirmed || StatusFor(true) != RequestReceived {
		t.Error("only bookings needing review should be requests")
	}
}
