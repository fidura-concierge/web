package httpapi

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"

	"fidura/backend/internal/store"
)

// fakeStore is an in-memory BookingStore + availability.Counter for handler
// tests. The real store has its own Postgres-backed tests.
type fakeStore struct {
	mu       sync.Mutex
	bookings map[uuid.UUID]store.Booking
	byKey    map[string]uuid.UUID
	extra    map[time.Time]int // pre-existing bookings per slot start (UTC)
	seq      int
}

func newFakeStore(extra map[time.Time]int) *fakeStore {
	if extra == nil {
		extra = map[time.Time]int{}
	}
	return &fakeStore{bookings: map[uuid.UUID]store.Booking{}, byKey: map[string]uuid.UUID{}, extra: extra}
}

func (f *fakeStore) CreateBooking(_ context.Context, nb store.NewBooking, capacity int) (store.Booking, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if id, ok := f.byKey[nb.IdempotencyKey]; ok {
		b := f.bookings[id]
		if b.RequestHash != nb.RequestHash {
			return store.Booking{}, false, store.ErrIdempotencyConflict
		}
		return b, false, nil
	}
	if f.countLocked(nb.Service, nb.AppointmentStart) >= capacity {
		return store.Booking{}, false, store.ErrSlotFull
	}
	f.seq++
	b := store.Booking{ID: uuid.New(), Reference: fmt.Sprintf("FCG-%06d", 1000+f.seq), NewBooking: nb, CreatedAt: time.Now()}
	f.bookings[b.ID] = b
	f.byKey[nb.IdempotencyKey] = b.ID
	return b, true, nil
}

func (f *fakeStore) GetBooking(_ context.Context, id uuid.UUID) (store.Booking, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, ok := f.bookings[id]
	if !ok {
		return store.Booking{}, store.ErrNotFound
	}
	return b, nil
}

func (f *fakeStore) CountBookedSlots(_ context.Context, service string, from, to time.Time) (map[time.Time]int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[time.Time]int{}
	for start, n := range f.extra {
		if !start.Before(from) && start.Before(to) {
			out[start.UTC()] += n
		}
	}
	for _, b := range f.bookings {
		if b.Service == service && !b.AppointmentStart.Before(from) && b.AppointmentStart.Before(to) {
			out[b.AppointmentStart.UTC()]++
		}
	}
	return out, nil
}

func (f *fakeStore) countLocked(service string, start time.Time) int {
	n := f.extra[start.UTC()]
	for _, b := range f.bookings {
		if b.Service == service && b.AppointmentStart.Equal(start) {
			n++
		}
	}
	return n
}
