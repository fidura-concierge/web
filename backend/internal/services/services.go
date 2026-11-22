// Package services holds each service's questionnaire answers as domain types
// and the rules that decide whether a set of answers is valid.
//
// The HTTP layer converts API types into these; pricing and booking only see
// validated domain values.
package services

import (
	"regexp"
	"strconv"
	"strings"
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

type validator struct{ fields []FieldError }

func (v *validator) add(field, msg string) { v.fields = append(v.fields, FieldError{field, msg}) }

func (v *validator) intRange(field string, n, lo, hi int) {
	if n < lo || n > hi {
		v.add(field, rangeMsg(lo, hi))
	}
}

func (v *validator) oneOf(field, value string, allowed ...string) {
	for _, a := range allowed {
		if value == a {
			return
		}
	}
	v.add(field, "Choose one of the options.")
}

func (v *validator) zip(field, zip string) {
	if !zipRE.MatchString(zip) {
		v.add(field, "Enter a 5-digit ZIP code.")
	}
}

func (v *validator) err() error {
	if len(v.fields) == 0 {
		return nil
	}
	return &ValidationError{Fields: v.fields}
}

var zipRE = regexp.MustCompile(`^\d{5}$`)

func rangeMsg(lo, hi int) string {
	return "Enter a number from " + strconv.Itoa(lo) + " to " + strconv.Itoa(hi) + "."
}
