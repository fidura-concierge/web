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

func postJSON(t *testing.T, h http.Handler, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	b, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func cleaningAnswers(overrides map[string]any) map[string]any {
	a := map[string]any{
		"service": "cleaning", "cleaningType": "standard", "frequency": "biweekly",
		"squareFeet": 2000, "homeType": "house", "bedrooms": 3, "fullBathrooms": 2,
		"halfBathrooms": 0, "homeLevels": 2, "pets": "none", "zip": "92067",
		"rotatingDeepCleaning": false, "addOns": []string{},
	}
	for k, v := range overrides {
		a[k] = v
	}
	return a
}

func decodeProblem(t *testing.T, rec *httptest.ResponseRecorder) Problem {
	t.Helper()
	var p Problem
	if err := json.Unmarshal(rec.Body.Bytes(), &p); err != nil {
		t.Fatalf("decode problem: %v (%s)", err, rec.Body)
	}
	return p
}

func hasField(p Problem, field string) bool {
	if p.FieldErrors == nil {
		return false
	}
	for _, f := range *p.FieldErrors {
		if f.Field == field {
			return true
		}
	}
	return false
}

func TestQuoteRangeWithoutSlot(t *testing.T) {
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{"answers": cleaningAnswers(nil)})
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var q Quote
	_ = json.Unmarshal(rec.Body.Bytes(), &q)
	if q.Kind != QuoteKindEstimate || q.Range == nil || q.Range.LowCents != 20000 || q.Range.HighCents != 24000 || q.AmountCents != nil {
		t.Fatalf("quote = %+v range=%+v", q, q.Range)
	}
}

func TestQuoteAmountWithSlot(t *testing.T) {
	mon12 := time.Date(2026, 11, 23, 12, 0, 0, 0, la)
	rec := postJSON(t, newTestHandler(t), "/api/quotes", map[string]any{
		"answers":   cleaningAnswers(nil),
		"slotStart": mon12.Format(time.RFC3339),
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var q Quote
	_ = json.Unmarshal(rec.Body.Bytes(), &q)
	if q.Kind != QuoteKindFinal || q.AmountCents == nil || *q.AmountCents != 23500 || q.Range != nil {
		t.Fatalf("quote = %+v", q)
	}
	if q.PaymentTiming != PaymentTimingAfterService || q.DueTodayCents != 0 || q.Period != BillingPeriodPerVisit {
		t.Errorf("payment = %+v", q)
	}
}

func TestQuoteRejections(t *testing.T) {
	mon9 := time.Date(2026, 11, 23, 9, 0, 0, 0, la)
	h := newTestServer(t, map[time.Time]int{mon9.UTC(): 2}).Handler()

	cases := map[string]struct {
		body      map[string]any
		code      string
		wantField string
	}{
		"rotating deep on monthly": {
			body:      map[string]any{"answers": cleaningAnswers(map[string]any{"frequency": "monthly", "rotatingDeepCleaning": true})},
			code:      "validation_failed",
			wantField: "answers.rotatingDeepCleaning",
		},
		"outside service area": {
			body:      map[string]any{"answers": cleaningAnswers(map[string]any{"zip": "90210"})},
			code:      "zip_not_served",
			wantField: "answers.zip",
		},
		"unknown service": {
			body:      map[string]any{"answers": map[string]any{"service": "dog-walking"}},
			code:      "validation_failed",
			wantField: "answers.service",
		},
		"slot full": {
			body:      map[string]any{"answers": cleaningAnswers(nil), "slotStart": mon9.Format(time.RFC3339)},
			code:      "slot_full",
			wantField: "slotStart",
		},
		"slot too soon": {
			body:      map[string]any{"answers": cleaningAnswers(nil), "slotStart": testNow.Add(5 * time.Hour).Truncate(time.Hour).Format(time.RFC3339)},
			code:      "slot_too_soon",
			wantField: "slotStart",
		},
		"not a window": {
			body:      map[string]any{"answers": cleaningAnswers(nil), "slotStart": time.Date(2026, 11, 23, 10, 30, 0, 0, la).Format(time.RFC3339)},
			code:      "slot_unknown",
			wantField: "slotStart",
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			rec := postJSON(t, h, "/api/quotes", tc.body)
			if rec.Code != http.StatusUnprocessableEntity {
				t.Fatalf("status %d: %s", rec.Code, rec.Body)
			}
			p := decodeProblem(t, rec)
			if p.Code != tc.code || !hasField(p, tc.wantField) {
				t.Errorf("problem = %+v fields=%v", p, p.FieldErrors)
			}
		})
	}
}

func TestQuoteMalformedJSON(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/quotes", strings.NewReader("{not json"))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	newTestHandler(t).ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest || decodeProblem(t, rec).Code != "bad_request" {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
}

func TestAvailability(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, http.MethodGet, "/api/availability?service=cleaning&zip=92067&days=3")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var a Availability
	if err := json.Unmarshal(rec.Body.Bytes(), &a); err != nil {
		t.Fatal(err)
	}
	if a.Timezone != "America/Los_Angeles" || len(a.Days) != 3 {
		t.Fatalf("availability = %+v", a)
	}
	if got := a.Days[2].Date.Format("2006-01-02"); got != "2026-11-23" {
		t.Errorf("third day = %s", got)
	}
	if !a.Days[2].Slots[0].Available || a.Days[1].Slots[0].Available {
		t.Errorf("Monday should be open and Sunday closed: %+v", a.Days)
	}
	if !strings.Contains(rec.Body.String(), `"start":"2026-11-23T09:00:00-08:00"`) {
		t.Errorf("slot times should carry the Pacific offset: %s", rec.Body)
	}

	for path, code := range map[string]string{
		"/api/availability?service=cleaning&zip=90210":         "zip_not_served",
		"/api/availability?service=cleaning&zip=abc":           "validation_failed",
		"/api/availability?service=nope&zip=92067":             "validation_failed",
		"/api/availability?service=cleaning&zip=92067&days=99": "validation_failed",
	} {
		rec := do(t, h, http.MethodGet, path)
		if rec.Code != http.StatusUnprocessableEntity || decodeProblem(t, rec).Code != code {
			t.Errorf("%s: status %d body %s", path, rec.Code, rec.Body)
		}
	}
}

func TestCatalogIncludesCleaningConfig(t *testing.T) {
	rec := do(t, newTestHandler(t), http.MethodGet, "/api/catalog")
	var c Catalog
	_ = json.Unmarshal(rec.Body.Bytes(), &c)
	if !c.Cleaning.AddOnsEnabled || c.Cleaning.RotatingDeepPerVisitCents != 2500 {
		t.Errorf("cleaning catalog = %+v", c.Cleaning)
	}
}
