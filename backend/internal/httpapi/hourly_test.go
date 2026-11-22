package httpapi

import (
	"encoding/json"
	"net/http"
	"testing"
)

func quoteRange(t *testing.T, answers map[string]any) (low, high int64) {
	t.Helper()
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{"answers": answers})
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var q Quote
	_ = json.Unmarshal(rec.Body.Bytes(), &q)
	return q.Range.LowCents, q.Range.HighCents
}

func householdAnswers(over map[string]any) map[string]any {
	a := map[string]any{
		"service": "household-management", "tasks": []string{"laundry-linen", "scheduling-coordination"},
		"frequency": "weekly", "hours": 3, "adults": 2, "children": 0, "pets": "none", "zip": "92037",
	}
	for k, v := range over {
		a[k] = v
	}
	return a
}

func TestHourlyQuotes(t *testing.T) {
	if lo, hi := quoteRange(t, map[string]any{
		"service": "home-organization", "areas": []string{"closets-wardrobes", "kitchen-pantry"},
		"spaces": 3, "hours": 3, "additionalServices": []string{}, "zip": "92037",
	}); lo != 28500 || hi != 32500 {
		t.Errorf("organization range = %d–%d", lo, hi)
	}
	if lo, hi := quoteRange(t, householdAnswers(nil)); lo != 20000 || hi != 23000 {
		t.Errorf("household range = %d–%d", lo, hi)
	}
	if lo, hi := quoteRange(t, map[string]any{
		"service": "concierge", "tasks": []string{"errands-personal", "vendor-scheduling"},
		"frequency": "one-time", "hours": 2, "zip": "92037", "timeOfDay": "morning",
	}); lo != 17000 || hi != 19000 {
		t.Errorf("concierge range = %d–%d", lo, hi)
	}
}

// Guide: tasks and household details describe priorities; they never change the rate.
func TestHouseholdRateIgnoresTasksAndHousehold(t *testing.T) {
	baseLo, baseHi := quoteRange(t, householdAnswers(nil))
	lo, hi := quoteRange(t, householdAnswers(map[string]any{
		"tasks":    []string{"laundry-linen", "grocery-errands", "meal-preparation", "scheduling-coordination", "vendor-maintenance", "general-assistance"},
		"adults":   6,
		"children": 4,
		"pets":     "multiple",
	}))
	if lo != baseLo || hi != baseHi {
		t.Errorf("price changed with tasks/household: %d–%d vs %d–%d", lo, hi, baseLo, baseHi)
	}
}

func TestHourlyMinimum(t *testing.T) {
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{"answers": map[string]any{
		"service": "home-organization", "areas": []string{"bedrooms"}, "spaces": 1, "hours": 2,
		"additionalServices": []string{}, "zip": "92037",
	}})
	if rec.Code != http.StatusUnprocessableEntity || !hasField(decodeProblem(t, rec), "answers.hours") {
		t.Fatalf("under-minimum hours: %d %s", rec.Code, rec.Body)
	}
}

func TestConciergeSpecialRequestIsReviewed(t *testing.T) {
	answers := map[string]any{
		"service": "concierge", "tasks": []string{"other-special-request"},
		"frequency": "one-time", "hours": 2, "zip": "92037", "timeOfDay": "flexible",
		"notes": "Pick up a framed print from the gallery.",
	}
	rec := postBooking(t, newTestHandler(t), "checkout-concierge-1", bookingBody(map[string]any{
		"answers": answers, "expectedAmountCents": 18500,
	}))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var b Booking
	_ = json.Unmarshal(rec.Body.Bytes(), &b)
	if b.Status != BookingStatusRequestReceived || b.Quote.Kind != QuoteKindEstimate {
		t.Errorf("status=%s kind=%s", b.Status, b.Quote.Kind)
	}
	if cal := do(t, newTestHandler(t), http.MethodGet, "/api/bookings/"+b.Id.String()+"/calendar.ics"); cal.Code == http.StatusOK {
		t.Error("requests shouldn't get calendar files")
	}
}

func TestCatalogHourlyOptions(t *testing.T) {
	var c Catalog
	_ = json.Unmarshal(do(t, newTestHandler(t), http.MethodGet, "/api/catalog").Body.Bytes(), &c)
	if c.HomeOrganization.MinimumHours != 3 || c.Concierge.MinimumHours != 1 || len(c.HouseholdManagement.HourOptions) != 6 {
		t.Errorf("hourly catalog = %+v %+v %+v", c.HomeOrganization, c.HouseholdManagement, c.Concierge)
	}
}
