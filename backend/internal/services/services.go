// Package services holds each service's questionnaire answers as domain types
// and the rules that decide whether a set of answers is valid.
//
// The HTTP layer converts API types into these; pricing and booking only see
// validated domain values.
package services

import (
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"fidura/backend/internal/catalog"
)

// FieldError points at one invalid field using the API's dotted path,
// relative to the answers object (e.g. "squareFeet").
type FieldError struct {
	Field   string
	Message string
}

// ValidationError collects field errors.
type ValidationError struct {
	Fields []FieldError
}

func (v *ValidationError) Error() string {
	parts := make([]string, len(v.Fields))
	for i, f := range v.Fields {
		parts[i] = f.Field + ": " + f.Message
	}
	return "invalid answers: " + strings.Join(parts, "; ")
}

// Validator collects field errors.
type Validator struct{ fields []FieldError }

// Add records an error for field.
func (v *Validator) Add(field, msg string) { v.fields = append(v.fields, FieldError{field, msg}) }

// Text trims *s in place, then checks it's given (when requiredMsg isn't
// empty) and at most max characters long.
func (v *Validator) Text(field string, s *string, max int, requiredMsg string) {
	*s = strings.TrimSpace(*s)
	switch {
	case requiredMsg != "" && *s == "":
		v.Add(field, requiredMsg)
	case utf8.RuneCountInString(*s) > max:
		v.Add(field, "Keep this under "+strconv.Itoa(max)+" characters.")
	}
}

// Err returns the collected errors as a *ValidationError, or nil.
func (v *Validator) Err() error {
	if len(v.fields) == 0 {
		return nil
	}
	return &ValidationError{Fields: v.fields}
}

func (v *Validator) intRange(field string, n, lo, hi int) {
	if n < lo || n > hi {
		v.Add(field, rangeMsg(lo, hi))
	}
}

func (v *Validator) oneOf(field, value string, allowed ...string) {
	if !slices.Contains(allowed, value) {
		v.Add(field, "Choose one of the options.")
	}
}

// choices checks a multi-select: known values, no duplicates, and at least
// one when requiredMsg isn't empty.
func (v *Validator) choices(field string, values, allowed []string, requiredMsg string) {
	if requiredMsg != "" && len(values) == 0 {
		v.Add(field, requiredMsg)
		return
	}
	for i, x := range values {
		switch {
		case !slices.Contains(allowed, x):
			v.Add(field, "Choose from the listed options.")
			return
		case slices.Contains(values[:i], x):
			v.Add(field, "Each option can be chosen once.")
			return
		}
	}
}

func (v *Validator) zip(field, zip string) {
	if !catalog.ValidZIP(zip) {
		v.Add(field, ZIPMessage)
	}
}

// notes trims and caps a free-text notes field.
func (v *Validator) notes(field string, s *string) { v.Text(field, s, MaxNotes, "") }

// MaxNotes is the length limit for free-text notes.
const MaxNotes = 1000

// ZIPMessage is the error for a malformed ZIP code.
const ZIPMessage = "Enter a 5-digit ZIP code."

func rangeMsg(lo, hi int) string {
	return "Enter a number from " + strconv.Itoa(lo) + " to " + strconv.Itoa(hi) + "."
}
