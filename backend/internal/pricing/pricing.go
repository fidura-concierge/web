// Package pricing computes demo prices from validated answers and catalog
// numbers. Functions are pure; all money is integer US cents.
package pricing

import "math"

// Kind says how firm a price is (values match the API's QuoteKind).
type Kind string

const (
	// Estimate: indicative, or an amount actual time may change.
	Estimate Kind = "estimate"
	// Final: fixed price.
	Final Kind = "final"
	// Preliminary: subject to an assessment.
	Preliminary Kind = "preliminary"
)

// Period says what one amount pays for (values match the API's BillingPeriod).
type Period string

const (
	PerVisit Period = "per-visit"
	PerMonth Period = "per-month"
	OneTime  Period = "one-time"
)

// Timing says when the customer is charged (values match the API's PaymentTiming).
type Timing string

const (
	AfterService Timing = "after-service"
	InAdvance    Timing = "in-advance"
)

// Quote is the price of one service configuration.
type Quote struct {
	// CheckoutKind is how firm AmountCents is once a slot is chosen. Without a
	// slot the API always presents the range as an estimate.
	CheckoutKind Kind
	AmountCents  int64
	LowCents     int64
	HighCents    int64
	Period       Period
	Timing       Timing
	// DueTodayCents is charged at booking.
	DueTodayCents   int64
	DurationMinutes int
	// StartingAt marks a "from" price that a review may raise.
	StartingAt bool
	// AssessmentRequired means there's no price until an assessment (amounts are 0).
	AssessmentRequired bool
}

// roundTo5 rounds cents to the nearest $5.
func roundTo5(cents float64) int64 {
	return int64(math.Round(cents/500)) * 500
}

// withRange fills LowCents/HighCents from AmountCents.
func withRange(q Quote, low, high float64) Quote {
	q.LowCents = roundTo5(float64(q.AmountCents) * low)
	q.HighCents = roundTo5(float64(q.AmountCents) * high)
	return q
}

// roundMinutes rounds to the nearest 30 minutes within [lo, hi].
func roundMinutes(m float64, lo, hi int) int {
	r := int(math.Round(m/30)) * 30
	return max(lo, min(hi, r))
}
