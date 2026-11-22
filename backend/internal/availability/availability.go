// Package availability generates bookable arrival windows: the catalog's
// daily windows in the service time zone, minus closed days, windows inside
// the lead time, and windows already holding their capacity of bookings.
//
// This is a demo scheduler; a real calendar integration would replace it
// behind the same methods.
package availability

import (
	"context"
	"errors"
	"time"

	"fidura/backend/internal/catalog"
)

var (
	// ErrUnknownSlot means the time isn't the start of an offered window.
	ErrUnknownSlot = errors.New("not an offered arrival window")
	// ErrTooSoon means the window is in the past or inside the lead time.
	ErrTooSoon = errors.New("arrival window is too soon")
	// ErrFull means the window has no capacity left.
	ErrFull = errors.New("arrival window is fully booked")
)

// Counter reports existing bookings per slot start (implemented by store.Store).
type Counter interface {
	CountBookedSlots(ctx context.Context, service string, from, to time.Time) (map[time.Time]int, error)
}

// Slot is one arrival window.
type Slot struct {
	Start, End time.Time
	Available  bool
}

// Day is a calendar day in the service time zone and its windows.
type Day struct {
	// Date is midnight local time.
	Date  time.Time
	Slots []Slot
}

// Planner computes availability. Now is injectable for tests.
type Planner struct {
	cat     *catalog.Catalog
	counter Counter
	Now     func() time.Time
}

// NewPlanner builds a Planner using the wall clock.
func NewPlanner(cat *catalog.Catalog, counter Counter) *Planner {
	return &Planner{cat: cat, counter: counter, Now: time.Now}
}

// Today is the current date in the service time zone (midnight local).
func (p *Planner) Today() time.Time {
	return midnight(p.Now().In(p.cat.Location()))
}

// Days returns n days of windows starting at from (any time on that date).
// Days beyond the booking horizon are omitted.
func (p *Planner) Days(ctx context.Context, service catalog.Slug, from time.Time, n int) ([]Day, error) {
	loc := p.cat.Location()
	first := midnight(from.In(loc))
	last := p.Today().AddDate(0, 0, p.cat.Availability.HorizonDays)

	var days []Day
	for i := range n {
		d := first.AddDate(0, 0, i)
		if d.After(last) {
			break
		}
		days = append(days, Day{Date: d, Slots: p.windows(d)})
	}
	if len(days) == 0 {
		return days, nil
	}

	lastDay := days[len(days)-1].Date
	counts, err := p.counter.CountBookedSlots(ctx, string(service), first, lastDay.AddDate(0, 0, 1))
	if err != nil {
		return nil, err
	}
	capacity := p.capacity(service)
	earliest := p.earliest()
	for i := range days {
		for j := range days[i].Slots {
			s := &days[i].Slots[j]
			s.Available = !p.cat.Availability.Closed(s.Start.Weekday()) &&
				!s.Start.Before(earliest) &&
				counts[s.Start.UTC()] < capacity
		}
	}
	return days, nil
}

// Find checks that start is an offered, bookable window and returns it.
func (p *Planner) Find(ctx context.Context, service catalog.Slug, start time.Time) (Slot, error) {
	local := start.In(p.cat.Location())
	day := midnight(local)
	var slot *Slot
	for _, s := range p.windows(day) {
		if s.Start.Equal(start) {
			slot = &s
			break
		}
	}
	if slot == nil || p.cat.Availability.Closed(local.Weekday()) || day.After(p.Today().AddDate(0, 0, p.cat.Availability.HorizonDays)) {
		return Slot{}, ErrUnknownSlot
	}
	if slot.Start.Before(p.earliest()) {
		return Slot{}, ErrTooSoon
	}
	counts, err := p.counter.CountBookedSlots(ctx, string(service), slot.Start, slot.Start.Add(time.Minute))
	if err != nil {
		return Slot{}, err
	}
	if counts[slot.Start.UTC()] >= p.capacity(service) {
		return Slot{}, ErrFull
	}
	slot.Available = true
	return *slot, nil
}

// windows builds the day's windows (availability not yet decided).
func (p *Planner) windows(day time.Time) []Slot {
	loc := p.cat.Location()
	y, m, d := day.Date()
	slots := make([]Slot, 0, len(p.cat.Availability.Windows))
	for _, w := range p.cat.Availability.Windows {
		s, e := w.Bounds()
		slots = append(slots, Slot{
			Start: time.Date(y, m, d, s/60, s%60, 0, 0, loc),
			End:   time.Date(y, m, d, e/60, e%60, 0, 0, loc),
		})
	}
	return slots
}

func (p *Planner) earliest() time.Time {
	return p.Now().Add(time.Duration(p.cat.Availability.LeadTimeHours) * time.Hour)
}

func (p *Planner) capacity(service catalog.Slug) int {
	svc, _ := p.cat.Services.Get(service)
	return svc.CapacityPerSlot
}

func midnight(t time.Time) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, t.Location())
}
