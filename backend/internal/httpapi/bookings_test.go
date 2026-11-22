package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var mon12 = time.Date(2026, 11, 23, 12, 0, 0, 0, la)

func bookingBody(overrides map[string]any) map[string]any {
	b := map[string]any{
		"answers":             cleaningAnswers(nil),
		"slotStart":           mon12.Format(time.RFC3339),
		"expectedAmountCents": 23500,
		"address":             map[string]any{"street": "1234 Example Drive", "city": "San Diego", "state": "CA"},
		"contact":             map[string]any{"fullName": "Jane Smith", "email": "jane@example.com", "phone": "(858) 555-0100"},
		"consent":             map[string]any{"terms": true, "paymentAuthorization": true},
	}
	for k, v := range overrides {
		b[k] = v
	}
	return b
}

func postBooking(t *testing.T, h http.Handler, key string, body any) *httptest.ResponseRecorder {
	t.Helper()
	b, _ := json.Marshal(body)
	req := httptest.NewRequest(http.MethodPost, "/api/bookings", bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	if key != "" {
		req.Header.Set("Idempotency-Key", key)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestCreateAndFetchBooking(t *testing.T) {
	h := newTestHandler(t)

	rec := postBooking(t, h, "checkout-0001", bookingBody(nil))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var b Booking
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	if b.Status != BookingStatusConfirmed || b.Service != ServiceSlugCleaning || b.Reference == "" {
		t.Errorf("booking = %+v", b)
	}
	if b.Quote.AmountCents == nil || *b.Quote.AmountCents != 23500 || b.Quote.Kind != QuoteKindFinal {
		t.Errorf("quote = %+v", b.Quote)
	}
	if b.Address.Zip != "92067" || b.Contact.Phone != "+18585550100" {
		t.Errorf("address/contact = %+v / %+v", b.Address, b.Contact)
	}
	if !b.Slot.Start.Equal(mon12) || !b.Slot.End.Equal(mon12.Add(3*time.Hour)) {
		t.Errorf("slot = %+v", b.Slot)
	}
	if ca, err := b.Answers.AsCleaningAnswers(); err != nil || ca.CleaningType != CleaningTypeStandard {
		t.Errorf("answers = %+v (%v)", ca, err)
	}

	got := do(t, h, http.MethodGet, "/api/bookings/"+b.Id.String())
	if got.Code != http.StatusOK || !strings.Contains(got.Body.String(), b.Reference) {
		t.Fatalf("GET: %d %s", got.Code, got.Body)
	}

	cal := do(t, h, http.MethodGet, "/api/bookings/"+b.Id.String()+"/calendar.ics")
	if cal.Code != http.StatusOK || cal.Header().Get("Content-Type") != "text/calendar" ||
		!strings.Contains(cal.Body.String(), "DTSTART:20261123T200000Z") {
		t.Fatalf("calendar: %d %s %s", cal.Code, cal.Header(), cal.Body)
	}

	if rec := do(t, h, http.MethodGet, "/api/bookings/0195f5c4-0000-7000-8000-000000000000"); rec.Code != http.StatusNotFound {
		t.Errorf("unknown booking: %d", rec.Code)
	}
}

func TestBookingIdempotency(t *testing.T) {
	h := newTestHandler(t)
	first := postBooking(t, h, "checkout-same", bookingBody(nil))
	again := postBooking(t, h, "checkout-same", bookingBody(nil))
	if first.Code != http.StatusCreated || again.Code != http.StatusOK {
		t.Fatalf("statuses %d, %d", first.Code, again.Code)
	}
	var a, b Booking
	_ = json.Unmarshal(first.Body.Bytes(), &a)
	_ = json.Unmarshal(again.Body.Bytes(), &b)
	if a.Id != b.Id {
		t.Errorf("retry created a second booking: %s vs %s", a.Id, b.Id)
	}

	changed := postBooking(t, h, "checkout-same", bookingBody(map[string]any{"notes": "different"}))
	if changed.Code != http.StatusConflict || decodeProblem(t, changed).Code != "idempotency_conflict" {
		t.Errorf("reused key: %d %s", changed.Code, changed.Body)
	}
}

func TestBookingPriceChanged(t *testing.T) {
	rec := postBooking(t, newTestHandler(t), "checkout-0002", bookingBody(map[string]any{"expectedAmountCents": 19900}))
	if rec.Code != http.StatusConflict {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	p := decodeProblem(t, rec)
	if p.Code != "price_changed" || p.Quote == nil || p.Quote.AmountCents == nil || *p.Quote.AmountCents != 23500 {
		t.Fatalf("problem = %+v quote=%+v", p, p.Quote)
	}
}

func TestBookingRejections(t *testing.T) {
	mon9 := time.Date(2026, 11, 23, 9, 0, 0, 0, la)
	h := newTestServer(t, map[time.Time]int{mon9.UTC(): 2}).Handler()

	cases := map[string]struct {
		body   map[string]any
		status int
		code   string
		field  string
	}{
		"missing consent": {
			body:   bookingBody(map[string]any{"consent": map[string]any{"terms": true, "paymentAuthorization": false}}),
			status: http.StatusUnprocessableEntity, code: "validation_failed", field: "consent.paymentAuthorization",
		},
		"bad email": {
			body:   bookingBody(map[string]any{"contact": map[string]any{"fullName": "J", "email": "nope", "phone": "8585550100"}}),
			status: http.StatusUnprocessableEntity, code: "validation_failed", field: "contact.email",
		},
		"out of state": {
			body:   bookingBody(map[string]any{"address": map[string]any{"street": "1 A St", "city": "Reno", "state": "NV"}}),
			status: http.StatusUnprocessableEntity, code: "validation_failed", field: "address.state",
		},
		"invalid answers": {
			body:   bookingBody(map[string]any{"answers": cleaningAnswers(map[string]any{"frequency": "monthly", "rotatingDeepCleaning": true})}),
			status: http.StatusUnprocessableEntity, code: "validation_failed", field: "answers.rotatingDeepCleaning",
		},
		"full slot": {
			body:   bookingBody(map[string]any{"slotStart": mon9.Format(time.RFC3339)}),
			status: http.StatusUnprocessableEntity, code: "slot_full", field: "slotStart",
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			rec := postBooking(t, h, "checkout-"+strings.ReplaceAll(name, " ", "-"), tc.body)
			if rec.Code != tc.status {
				t.Fatalf("status %d: %s", rec.Code, rec.Body)
			}
			if p := decodeProblem(t, rec); p.Code != tc.code || !hasField(p, tc.field) {
				t.Errorf("problem = %+v fields=%v", p, p.FieldErrors)
			}
		})
	}

	if rec := postBooking(t, h, "", bookingBody(nil)); rec.Code != http.StatusBadRequest {
		t.Errorf("missing Idempotency-Key: %d %s", rec.Code, rec.Body)
	}
}

func TestSlotFillsUp(t *testing.T) {
	h := newTestHandler(t) // cleaning capacity 2
	for i, want := range []int{http.StatusCreated, http.StatusCreated, http.StatusUnprocessableEntity} {
		rec := postBooking(t, h, "checkout-fill-"+string(rune('a'+i)), bookingBody(nil))
		if rec.Code != want {
			t.Fatalf("booking %d: status %d, want %d (%s)", i, rec.Code, want, rec.Body)
		}
	}
	avail := do(t, h, http.MethodGet, "/api/availability?service=cleaning&zip=92067&from=2026-11-23&days=1")
	if !strings.Contains(avail.Body.String(), `"available":false,"end":"2026-11-23T15:00:00-08:00"`) {
		t.Errorf("full window should show unavailable: %s", avail.Body)
	}
}
