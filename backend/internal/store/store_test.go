package store

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"regexp"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// newTestStore opens a Store in a fresh schema of the dev database and drops
// the schema afterwards. Skips when DATABASE_URL isn't set (run via
// `make test-backend`, which starts Postgres).
func newTestStore(t *testing.T) *Store {
	t.Helper()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		t.Skip("DATABASE_URL not set")
	}
	ctx := context.Background()

	var b [6]byte
	_, _ = rand.Read(b[:])
	schema := "test_" + hex.EncodeToString(b[:])

	admin, err := pgx.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = admin.Exec(context.Background(), "DROP SCHEMA "+schema+" CASCADE")
		_ = admin.Close(context.Background())
	})

	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	s, err := OpenConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	return s
}

var slot = time.Date(2026, 11, 12, 17, 0, 0, 0, time.UTC) // 9:00 AM Pacific

func sample(key string) NewBooking {
	return NewBooking{
		Service:          "cleaning",
		Status:           StatusConfirmed,
		Answers:          json.RawMessage(`{"cleaningType":"standard"}`),
		Quote:            json.RawMessage(`{"amountCents":23500}`),
		AppointmentStart: slot,
		AppointmentEnd:   slot.Add(3 * time.Hour),
		Timezone:         "America/Los_Angeles",
		Address:          json.RawMessage(`{"street":"1 Main St","city":"San Diego","state":"CA","zip":"92037"}`),
		Contact:          json.RawMessage(`{"fullName":"Test Person","email":"t@example.com","phone":"+18585550100"}`),
		IdempotencyKey:   key,
		RequestHash:      "hash-" + key,
	}
}

func TestCreateAndGet(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()

	b, created, err := s.CreateBooking(ctx, sample("k1"), 2)
	if err != nil || !created {
		t.Fatalf("create: created=%v err=%v", created, err)
	}
	if !regexp.MustCompile(`^FCG-\d{6}$`).MatchString(b.Reference) {
		t.Errorf("reference = %q", b.Reference)
	}
	if b.CareRecipient != nil {
		t.Errorf("care recipient = %s, want NULL", b.CareRecipient)
	}

	got, err := s.GetBooking(ctx, b.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Reference != b.Reference || got.Status != StatusConfirmed || !got.AppointmentStart.Equal(slot) {
		t.Errorf("got %+v", got)
	}
	var answers map[string]string
	if err := json.Unmarshal(got.Answers, &answers); err != nil || answers["cleaningType"] != "standard" {
		t.Errorf("answers = %s (%v)", got.Answers, err)
	}

	if _, err := s.GetBooking(ctx, uuid.New()); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown id: err = %v", err)
	}
}

func TestIdempotency(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()

	first, _, err := s.CreateBooking(ctx, sample("same"), 5)
	if err != nil {
		t.Fatal(err)
	}
	again, created, err := s.CreateBooking(ctx, sample("same"), 5)
	if err != nil || created || again.ID != first.ID {
		t.Fatalf("retry: id=%v created=%v err=%v", again.ID, created, err)
	}

	different := sample("same")
	different.RequestHash = "other"
	if _, _, err := s.CreateBooking(ctx, different, 5); !errors.Is(err, ErrIdempotencyConflict) {
		t.Fatalf("reused key: err = %v", err)
	}
}

func TestSlotCapacity(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()

	for _, k := range []string{"a", "b"} {
		if _, _, err := s.CreateBooking(ctx, sample(k), 2); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := s.CreateBooking(ctx, sample("c"), 2); !errors.Is(err, ErrSlotFull) {
		t.Fatalf("third booking: err = %v", err)
	}

	// Another service's bookings don't count against this slot.
	other := sample("d")
	other.Service = "concierge"
	if _, _, err := s.CreateBooking(ctx, other, 2); err != nil {
		t.Fatalf("other service: %v", err)
	}
}

func TestConcurrentBookingsRespectCapacity(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()

	const attempts, capacity = 8, 3
	var wg sync.WaitGroup
	var mu sync.Mutex
	ok, full := 0, 0
	for i := range attempts {
		wg.Go(func() {
			_, _, err := s.CreateBooking(ctx, sample(string(rune('a'+i))), capacity)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				ok++
			case errors.Is(err, ErrSlotFull):
				full++
			default:
				t.Errorf("unexpected: %v", err)
			}
		})
	}
	wg.Wait()
	if ok != capacity || full != attempts-capacity {
		t.Fatalf("ok=%d full=%d, want %d/%d", ok, full, capacity, attempts-capacity)
	}
}

func TestCountBookedSlots(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()

	later := sample("later")
	later.AppointmentStart = slot.Add(3 * time.Hour)
	later.AppointmentEnd = later.AppointmentStart.Add(3 * time.Hour)
	for _, nb := range []NewBooking{sample("x"), sample("y"), later} {
		if _, _, err := s.CreateBooking(ctx, nb, 5); err != nil {
			t.Fatal(err)
		}
	}

	counts, err := s.CountBookedSlots(ctx, "cleaning", slot.Add(-time.Hour), slot.Add(24*time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	if counts[slot] != 2 || counts[later.AppointmentStart] != 1 || len(counts) != 2 {
		t.Errorf("counts = %v", counts)
	}
}
