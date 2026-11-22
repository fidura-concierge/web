package httpapi

import (
	"encoding/json"
	"maps"
	"net/http"
	"testing"
)

func homeCareAnswers(over map[string]any) map[string]any {
	a := map[string]any{
		"service": "home-care", "needs": []string{"companionship", "meals-hydration"},
		"careSchedule": "ongoing", "daysPerWeek": 3, "hoursPerVisit": 4, "zip": "92037",
	}
	maps.Copy(a, over)
	return a
}

var recipient = map[string]any{"firstName": "Mary", "lastName": "Smith", "relationship": "parent"}

func TestHomeCareQuote(t *testing.T) {
	if lo, hi := quoteRange(t, homeCareAnswers(nil)); lo != 16000 || hi != 19000 {
		t.Errorf("range = %d–%d", lo, hi)
	}
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{
		"answers": map[string]any{"service": "home-care", "needs": []string{"companionship"}, "careSchedule": "not-sure", "zip": "92037"},
	})
	var q Quote
	_ = json.Unmarshal(rec.Body.Bytes(), &q)
	if rec.Code != http.StatusOK || q.AssessmentRequired == nil || !*q.AssessmentRequired || q.Kind != QuoteKindEstimate {
		t.Errorf("not sure: %d %s", rec.Code, rec.Body)
	}
}

func TestHomeCareBookingIsAlwaysARequest(t *testing.T) {
	h := newTestHandler(t)

	rec := postBooking(t, h, "checkout-care-1", bookingBody(map[string]any{
		"answers": homeCareAnswers(nil), "expectedAmountCents": 17600, "careRecipient": recipient,
		"notes": "Prefers afternoon walks.",
	}))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var b Booking
	_ = json.Unmarshal(rec.Body.Bytes(), &b)
	if b.Status != BookingStatusRequestReceived || b.Quote.Kind != QuoteKindPreliminary {
		t.Errorf("status=%s kind=%s", b.Status, b.Quote.Kind)
	}
	if b.CareRecipient == nil || b.CareRecipient.FirstName != "Mary" || b.Notes == nil || *b.Notes != "Prefers afternoon walks." {
		t.Errorf("recipient=%+v notes=%v", b.CareRecipient, b.Notes)
	}

	// "Not Sure Yet" books an assessment request with no price.
	rec = postBooking(t, h, "checkout-care-2", bookingBody(map[string]any{
		"answers":             map[string]any{"service": "home-care", "needs": []string{"mobility-transfers"}, "careSchedule": "not-sure", "zip": "92037"},
		"expectedAmountCents": 0,
		"careRecipient":       recipient,
	}))
	if rec.Code != http.StatusCreated {
		t.Fatalf("not sure: %d %s", rec.Code, rec.Body)
	}
}

func TestCareRecipientRules(t *testing.T) {
	h := newTestHandler(t)
	rec := postBooking(t, h, "checkout-care-3", bookingBody(map[string]any{"answers": homeCareAnswers(nil), "expectedAmountCents": 17600}))
	if rec.Code != http.StatusUnprocessableEntity || !hasField(decodeProblem(t, rec), "careRecipient.firstName") {
		t.Errorf("missing recipient: %d %s", rec.Code, rec.Body)
	}
	rec = postBooking(t, h, "checkout-care-4", bookingBody(map[string]any{"careRecipient": recipient}))
	if rec.Code != http.StatusUnprocessableEntity || !hasField(decodeProblem(t, rec), "careRecipient") {
		t.Errorf("recipient on cleaning: %d %s", rec.Code, rec.Body)
	}
}

func TestCatalogCarePackages(t *testing.T) {
	var c Catalog
	_ = json.Unmarshal(do(t, newTestHandler(t), http.MethodGet, "/api/catalog").Body.Bytes(), &c)
	if len(c.HomeCare.Packages) != 4 || c.HomeCare.Packages[0].Name != "Care Package A" || len(c.HomeCare.HourOptions) == 0 {
		t.Errorf("home care catalog = %+v", c.HomeCare)
	}
}
