package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

// Error is an API error rendered as RFC 9457 problem details. Handlers return
// it (or wrap it) as a plain Go error; the strict handler's error hook turns
// it into the response.
type Error struct {
	Status int
	Code   string
	Title  string
	Detail string
	Fields []FieldError
	// Quote is the current price, sent with price_changed.
	Quote *Quote
}

func (e *Error) Error() string {
	if e.Detail != "" {
		return e.Code + ": " + e.Detail
	}
	return e.Code
}

// NotFound is a 404 with a stable code.
func NotFound(code, detail string) *Error {
	return &Error{Status: http.StatusNotFound, Code: code, Title: "Not found", Detail: detail}
}

// BadRequest is a 400 for malformed requests.
func BadRequest(detail string) *Error {
	return &Error{Status: http.StatusBadRequest, Code: "bad_request", Title: "Bad request", Detail: detail}
}

// Invalid is a 422 carrying per-field messages.
func Invalid(fields []FieldError) *Error {
	return &Error{
		Status: http.StatusUnprocessableEntity,
		Code:   "validation_failed",
		Title:  "Some fields need attention",
		Fields: fields,
	}
}

func (e *Error) problem() Problem {
	p := Problem{Status: e.Status, Code: e.Code, Title: e.Title}
	if e.Title == "" {
		p.Title = http.StatusText(e.Status)
	}
	if e.Detail != "" {
		p.Detail = &e.Detail
	}
	if len(e.Fields) > 0 {
		p.FieldErrors = &e.Fields
	}
	p.Quote = e.Quote
	return p
}

func writeProblem(w http.ResponseWriter, e *Error) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(e.Status)
	_ = json.NewEncoder(w).Encode(e.problem())
}

var errInternal = &Error{Status: http.StatusInternalServerError, Code: "internal", Title: "Something went wrong"}

// writeError renders err; anything that isn't an *Error becomes an opaque 500
// and is logged with the request ID.
func writeError(w http.ResponseWriter, r *http.Request, err error) {
	var apiErr *Error
	if errors.As(err, &apiErr) {
		writeProblem(w, apiErr)
		return
	}
	slog.ErrorContext(r.Context(), "unhandled error", "err", err, "request_id", RequestID(r.Context()))
	writeProblem(w, errInternal)
}

// requestError handles request decoding failures (bad JSON, bad parameters).
func requestError(w http.ResponseWriter, _ *http.Request, err error) {
	writeProblem(w, BadRequest(err.Error()))
}
