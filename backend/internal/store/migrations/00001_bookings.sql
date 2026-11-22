-- +goose Up
-- Human-readable booking references: FCG-001001, FCG-001002, ...
CREATE SEQUENCE booking_reference_seq START WITH 1001;

CREATE TABLE bookings (
    id                uuid        PRIMARY KEY,
    reference         text        NOT NULL UNIQUE,
    service           text        NOT NULL,
    status            text        NOT NULL CHECK (status IN ('confirmed', 'request-received', 'cancelled')),
    -- Questionnaire answers exactly as validated, and the price snapshot the
    -- customer accepted. Both are service-specific, hence jsonb.
    answers           jsonb       NOT NULL,
    quote             jsonb       NOT NULL,
    appointment_start timestamptz NOT NULL,
    appointment_end   timestamptz NOT NULL CHECK (appointment_end > appointment_start),
    timezone          text        NOT NULL,
    address           jsonb       NOT NULL,
    contact           jsonb       NOT NULL,
    care_recipient    jsonb,
    notes             text        NOT NULL DEFAULT '',
    -- Client-supplied key making POST /bookings safe to retry, plus a hash of
    -- the request body so reusing a key for a different booking is rejected.
    idempotency_key   text        NOT NULL UNIQUE,
    request_hash      text        NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now()
);

-- Slot capacity checks and availability counts.
CREATE INDEX bookings_active_slot_idx ON bookings (service, appointment_start) WHERE status <> 'cancelled';

-- +goose Down
DROP TABLE bookings;
DROP SEQUENCE booking_reference_seq;
