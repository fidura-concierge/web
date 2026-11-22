package availability

import (
	"context"
	"errors"
	"testing"
	"time"

	"fidura/backend/internal/catalog"
)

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

func newPlanner(t *testing.T, now time.Time, counts fakeCounter) (*Planner, *time.Location) {
	t.Helper()
	cat, err := catalog.Load("")
	if err != nil {
		t.Fatal(err)
	}
	p := NewPlanner(cat, counts)
	p.Now = func() time.Time { return now }
	return p, cat.Location()
}

func TestDays(t *testing.T) {
	la, _ := time.LoadLocation("America/Los_Angeles")
	now := time.Date(2026, 11, 21, 10, 0, 0, 0, la) // Saturday 10:00
	mon9 := time.Date(2026, 11, 23, 9, 0, 0, 0, la)
	p, _ := newPlanner(t, now, fakeCounter{mon9.UTC(): 2}) // cleaning capacity is 2

	days, err := p.Days(context.Background(), catalog.Cleaning, p.Today(), 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 3 {
		t.Fatalf("got %d days", len(days))
	}

	avail := func(d Day) []bool {
		out := make([]bool, len(d.Slots))
		for i, s := range d.Slots {
			out[i] = s.Available
		}
		return out
	}
	want := [][]bool{
		{false, false, false}, // Saturday: inside 24h lead time
		{false, false, false}, // Sunday: closed
		{false, true, true},   // Monday: 9:00 full
	}
	for i, d := range days {
		got := avail(d)
		for j := range got {
			if got[j] != want[i][j] {
				t.Errorf("%s slots = %v, want %v", d.Date.Format("Mon"), got, want[i])
				break
			}
		}
	}

	first := days[2].Slots[0]
	if first.Start.Format("15:04 MST") != "09:00 PST" || first.End.Format("15:04") != "12:00" {
		t.Errorf("window = %s–%s", first.Start, first.End)
	}
}

func TestDaysAcrossDSTChange(t *testing.T) {
	la, _ := time.LoadLocation("America/Los_Angeles")
	now := time.Date(2026, 10, 28, 8, 0, 0, 0, la) // DST ends Sunday 2026-11-01
	p, _ := newPlanner(t, now, fakeCounter{})
	days, err := p.Days(context.Background(), catalog.Cleaning, p.Today(), 7)
	if err != nil {
		t.Fatal(err)
	}
	before, after := days[2].Slots[0].Start, days[5].Slots[0].Start // Fri 10-30, Mon 11-02
	if before.Format("15:04 -0700") != "09:00 -0700" || after.Format("15:04 -0700") != "09:00 -0800" {
		t.Errorf("before=%s after=%s", before, after)
	}
}

func TestFind(t *testing.T) {
	la, _ := time.LoadLocation("America/Los_Angeles")
	now := time.Date(2026, 11, 21, 10, 0, 0, 0, la)
	mon9 := time.Date(2026, 11, 23, 9, 0, 0, 0, la)
	mon12 := time.Date(2026, 11, 23, 12, 0, 0, 0, la)
	p, _ := newPlanner(t, now, fakeCounter{mon9.UTC(): 2})
	ctx := context.Background()

	s, err := p.Find(ctx, catalog.Cleaning, mon12.UTC())
	if err != nil || !s.End.Equal(mon12.Add(3*time.Hour)) {
		t.Fatalf("Find(mon 12:00) = %+v, %v", s, err)
	}
	for name, tc := range map[string]struct {
		start time.Time
		want  error
	}{
		"full":         {mon9, ErrFull},
		"too soon":     {time.Date(2026, 11, 21, 15, 0, 0, 0, la), ErrTooSoon},
		"closed day":   {time.Date(2026, 11, 22, 12, 0, 0, 0, la), ErrUnknownSlot},
		"off window":   {time.Date(2026, 11, 23, 10, 30, 0, 0, la), ErrUnknownSlot},
		"past horizon": {time.Date(2027, 3, 1, 9, 0, 0, 0, la), ErrUnknownSlot},
	} {
		if _, err := p.Find(ctx, catalog.Cleaning, tc.start); !errors.Is(err, tc.want) {
			t.Errorf("%s: err = %v, want %v", name, err, tc.want)
		}
	}
}
