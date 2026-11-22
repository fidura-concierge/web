package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"fidura/backend/internal/availability"
	"fidura/backend/internal/catalog"
)

// fakeCounter stands in for the store's booking counts.
type fakeCounter map[time.Time]int

func (f fakeCounter) CountBookedSlots(_ context.Context, _ string, from, to time.Time) (map[time.Time]int, error) {
	out := map[time.Time]int{}
	for k, v := range f {
		if !k.Before(from) && k.Before(to) {
			out[k.UTC()] = v
		}
	}
	return out, nil
}

var la, _ = time.LoadLocation("America/Los_Angeles")

// testNow is Saturday 2026-11-21 10:00 Pacific.
var testNow = time.Date(2026, 11, 21, 10, 0, 0, 0, la)

func newTestServer(t *testing.T, counts fakeCounter) *Server {
	t.Helper()
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	planner := availability.NewPlanner(cat, counts)
	planner.Now = func() time.Time { return testNow }
	return NewServer(cat, true, planner)
}

func newTestHandler(t *testing.T) http.Handler {
	t.Helper()
	return newTestServer(t, fakeCounter{}).Handler()
}

func do(t *testing.T, h http.Handler, method, path string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, path, nil))
	return rec
}

func TestGetCatalog(t *testing.T) {
	rec := do(t, newTestHandler(t), http.MethodGet, "/api/catalog")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s", rec.Code, rec.Body)
	}
	var got Catalog
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if !got.Demo || got.Timezone != "America/Los_Angeles" {
		t.Errorf("demo=%v timezone=%q", got.Demo, got.Timezone)
	}
	if len(got.Services) != len(catalog.Slugs) {
		t.Fatalf("got %d services, want %d", len(got.Services), len(catalog.Slugs))
	}
	for i, s := range got.Services {
		if string(s.Slug) != string(catalog.Slugs[i]) || !s.Slug.Valid() {
			t.Errorf("services[%d] = %q, want %q", i, s.Slug, catalog.Slugs[i])
		}
	}
}

func TestUnknownAPIRouteIsProblemJSON(t *testing.T) {
	rec := do(t, newTestHandler(t), http.MethodGet, "/api/nope")
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
		t.Errorf("content-type = %q", ct)
	}
	var p Problem
	if err := json.Unmarshal(rec.Body.Bytes(), &p); err != nil {
		t.Fatal(err)
	}
	if p.Code != "route_not_found" || p.Status != http.StatusNotFound {
		t.Errorf("problem = %+v", p)
	}
}

func TestRequestIDEchoedOrGenerated(t *testing.T) {
	h := newTestHandler(t)

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("X-Request-Id", "abc-123")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if got := rec.Header().Get("X-Request-Id"); got != "abc-123" {
		t.Errorf("echoed id = %q", got)
	}

	req = httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("X-Request-Id", "bad id with spaces")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if got := rec.Header().Get("X-Request-Id"); got == "" || got == "bad id with spaces" {
		t.Errorf("unsafe id not replaced: %q", got)
	}
}

func TestPanicBecomesProblem(t *testing.T) {
	h := withRecover(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("boom") }))
	rec := do(t, h, http.MethodGet, "/x")
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d", rec.Code)
	}
	var p Problem
	_ = json.Unmarshal(rec.Body.Bytes(), &p)
	if p.Code != "internal" {
		t.Errorf("problem = %+v", p)
	}
}
