package httpapi

import (
	"encoding/json"
	"net/http"
	"testing"
)

func homeWatchAnswers(over map[string]any) map[string]any {
	a := map[string]any{
		"service": "home-watch", "visitType": "routine", "plan": "one-time",
		"propertyType": "single-family", "squareFootage": "2500-3000", "zip": "92037",
		"additionalRequests": []string{},
	}
	for k, v := range over {
		a[k] = v
	}
	return a
}

func bookHomeWatch(t *testing.T, key string, answers map[string]any, amount int) (int, Booking) {
	t.Helper()
	rec := postBooking(t, newTestHandler(t), key, bookingBody(map[string]any{"answers": answers, "expectedAmountCents": amount}))
	var b Booking
	_ = json.Unmarshal(rec.Body.Bytes(), &b)
	return rec.Code, b
}

func TestHomeWatchQuotes(t *testing.T) {
	if lo, hi := quoteRange(t, homeWatchAnswers(nil)); lo != 8500 || hi != 11000 {
		t.Errorf("one-time range = %d–%d", lo, hi)
	}
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{
		"answers": homeWatchAnswers(map[string]any{"plan": "ongoing", "ongoingPlan": "complete"}),
	})
	var q Quote
	_ = json.Unmarshal(rec.Body.Bytes(), &q)
	if q.Range == nil || q.Range.LowCents != 22900 || q.Period != BillingPeriodPerMonth || q.PaymentTiming != PaymentTimingInAdvance || q.DueTodayCents != 22900 {
		t.Errorf("complete plan quote = %+v range=%+v", q, q.Range)
	}
}

func TestHomeWatchOngoingRejectsOneTimeExtras(t *testing.T) {
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{
		"answers": homeWatchAnswers(map[string]any{"plan": "ongoing", "ongoingPlan": "essential", "additionalRequests": []string{"plant-check"}}),
	})
	if rec.Code != http.StatusUnprocessableEntity || !hasField(decodeProblem(t, rec), "answers.additionalRequests") {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
}

func TestHomeWatchBookingStatuses(t *testing.T) {
	if code, b := bookHomeWatch(t, "checkout-hw-routine", homeWatchAnswers(nil), 10000); code != http.StatusCreated || b.Status != BookingStatusConfirmed {
		t.Errorf("routine one-time: %d %s", code, b.Status)
	}
	if code, b := bookHomeWatch(t, "checkout-hw-plan", homeWatchAnswers(map[string]any{"plan": "ongoing", "ongoingPlan": "signature"}), 36900); code != http.StatusCreated || b.Status != BookingStatusConfirmed || b.Quote.PaymentTiming != PaymentTimingInAdvance {
		t.Errorf("signature plan: %d %s %s", code, b.Status, b.Quote.PaymentTiming)
	}
	if code, b := bookHomeWatch(t, "checkout-hw-estate", homeWatchAnswers(map[string]any{"plan": "ongoing", "ongoingPlan": "estate"}), 67500); code != http.StatusCreated || b.Status != BookingStatusRequestReceived {
		t.Errorf("estate plan should be reviewed: %d %s", code, b.Status)
	}
	if code, b := bookHomeWatch(t, "checkout-hw-special", homeWatchAnswers(map[string]any{"additionalRequests": []string{"other-special-request"}, "specialRequests": "Check the wine fridge"}), 10000); code != http.StatusCreated || b.Status != BookingStatusRequestReceived {
		t.Errorf("special request should be reviewed: %d %s", code, b.Status)
	}
}

func TestCatalogHomeWatchPlans(t *testing.T) {
	var c Catalog
	_ = json.Unmarshal(do(t, newTestHandler(t), http.MethodGet, "/api/catalog").Body.Bytes(), &c)
	if len(c.HomeWatch.Plans) != 4 || c.HomeWatch.Plans[0].Name != "Essential" || !c.HomeWatch.Plans[3].StartingAt || !c.HomeWatch.Plans[3].RequiresReview {
		t.Errorf("plans = %+v", c.HomeWatch.Plans)
	}
}
