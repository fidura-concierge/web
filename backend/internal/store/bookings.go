package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var (
	// ErrNotFound means no booking has that ID.
	ErrNotFound = errors.New("booking not found")
	// ErrSlotFull means the slot already holds as many bookings as it can.
	ErrSlotFull = errors.New("slot is full")
	// ErrIdempotencyConflict means the key was already used for a different request.
	ErrIdempotencyConflict = errors.New("idempotency key reused with a different request")
)

// Booking statuses stored in the database.
const (
	StatusConfirmed       = "confirmed"
	StatusRequestReceived = "request-received"
	StatusCancelled       = "cancelled"
)

// NewBooking is what callers supply to create a booking. JSON fields are
// stored verbatim; the booking package owns their shape.
type NewBooking struct {
	Service          string
	Status           string
	Answers          json.RawMessage
	Quote            json.RawMessage
	AppointmentStart time.Time
	AppointmentEnd   time.Time
	Timezone         string
	Address          json.RawMessage
	Contact          json.RawMessage
	CareRecipient    json.RawMessage // nil when not applicable
	Notes            string
	IdempotencyKey   string
	RequestHash      string
}

// Booking is a stored booking.
type Booking struct {
	ID        uuid.UUID
	Reference string
	NewBooking
	CreatedAt time.Time
}

const bookingColumns = `id, reference, service, status, answers, quote, appointment_start, appointment_end,
	timezone, address, contact, care_recipient, notes, idempotency_key, request_hash, created_at`

func scanBooking(row pgx.Row) (Booking, error) {
	var b Booking
	err := row.Scan(&b.ID, &b.Reference, &b.Service, &b.Status, &b.Answers, &b.Quote,
		&b.AppointmentStart, &b.AppointmentEnd, &b.Timezone, &b.Address, &b.Contact,
		&b.CareRecipient, &b.Notes, &b.IdempotencyKey, &b.RequestHash, &b.CreatedAt)
	return b, err
}

// CreateBooking inserts nb unless its slot already holds `capacity` active
// bookings. Retrying with the same idempotency key and request hash returns
// the original booking with created=false.
//
// Requests for the same slot are serialized with a transaction-scoped
// advisory lock, so concurrent bookings can't overfill it.
func (s *Store) CreateBooking(ctx context.Context, nb NewBooking, capacity int) (b Booking, created bool, err error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Booking{}, false, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1 || '|' || $2::text, 0))`,
		nb.Service, nb.AppointmentStart.UTC()); err != nil {
		return Booking{}, false, fmt.Errorf("lock slot: %w", err)
	}

	existing, err := scanBooking(tx.QueryRow(ctx,
		`SELECT `+bookingColumns+` FROM bookings WHERE idempotency_key = $1`, nb.IdempotencyKey))
	switch {
	case err == nil:
		if existing.RequestHash != nb.RequestHash {
			return Booking{}, false, ErrIdempotencyConflict
		}
		return existing, false, nil
	case !errors.Is(err, pgx.ErrNoRows):
		return Booking{}, false, err
	}

	var taken int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM bookings WHERE service = $1 AND appointment_start = $2 AND status <> 'cancelled'`,
		nb.Service, nb.AppointmentStart).Scan(&taken); err != nil {
		return Booking{}, false, err
	}
	if taken >= capacity {
		return Booking{}, false, ErrSlotFull
	}

	id, err := uuid.NewV7()
	if err != nil {
		return Booking{}, false, err
	}
	b, err = scanBooking(tx.QueryRow(ctx, `
		INSERT INTO bookings (id, reference, service, status, answers, quote, appointment_start, appointment_end,
			timezone, address, contact, care_recipient, notes, idempotency_key, request_hash)
		VALUES ($1, 'FCG-' || lpad(nextval('booking_reference_seq')::text, 6, '0'),
			$2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
		RETURNING `+bookingColumns,
		id, nb.Service, nb.Status, nb.Answers, nb.Quote, nb.AppointmentStart, nb.AppointmentEnd,
		nb.Timezone, nb.Address, nb.Contact, nullJSON(nb.CareRecipient), nb.Notes, nb.IdempotencyKey, nb.RequestHash))
	if err != nil {
		// Same key used concurrently for a different slot (different lock).
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" && pgErr.ConstraintName == "bookings_idempotency_key_key" {
			return Booking{}, false, ErrIdempotencyConflict
		}
		return Booking{}, false, fmt.Errorf("insert booking: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Booking{}, false, err
	}
	return b, true, nil
}

// GetBooking loads a booking by ID.
func (s *Store) GetBooking(ctx context.Context, id uuid.UUID) (Booking, error) {
	b, err := scanBooking(s.pool.QueryRow(ctx, `SELECT `+bookingColumns+` FROM bookings WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, ErrNotFound
	}
	return b, err
}

// CountBookedSlots returns how many active bookings start at each time in
// [from, to) for a service.
func (s *Store) CountBookedSlots(ctx context.Context, service string, from, to time.Time) (map[time.Time]int, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT appointment_start, count(*) FROM bookings
		WHERE service = $1 AND appointment_start >= $2 AND appointment_start < $3 AND status <> 'cancelled'
		GROUP BY appointment_start`, service, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	counts := map[time.Time]int{}
	for rows.Next() {
		var start time.Time
		var n int
		if err := rows.Scan(&start, &n); err != nil {
			return nil, err
		}
		counts[start.UTC()] = n
	}
	return counts, rows.Err()
}

func nullJSON(b json.RawMessage) any {
	if len(b) == 0 {
		return nil
	}
	return b
}
