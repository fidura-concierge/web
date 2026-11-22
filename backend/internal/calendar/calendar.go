// Package calendar renders bookings as iCalendar (RFC 5545) files.
package calendar

import (
	"strings"
	"time"
)

// Event is one appointment.
type Event struct {
	UID         string
	Summary     string
	Description string
	Location    string
	Start, End  time.Time
	Created     time.Time
}

// ICS renders a single-event calendar. Times are written in UTC so no
// VTIMEZONE block is needed.
func ICS(e Event) []byte {
	var b strings.Builder
	line := func(s string) {
		b.WriteString(fold(s))
		b.WriteString("\r\n")
	}
	line("BEGIN:VCALENDAR")
	line("VERSION:2.0")
	line("PRODID:-//Fidura//Booking//EN")
	line("CALSCALE:GREGORIAN")
	line("METHOD:PUBLISH")
	line("BEGIN:VEVENT")
	line("UID:" + escape(e.UID))
	line("DTSTAMP:" + stamp(e.Created))
	line("DTSTART:" + stamp(e.Start))
	line("DTEND:" + stamp(e.End))
	line("SUMMARY:" + escape(e.Summary))
	if e.Location != "" {
		line("LOCATION:" + escape(e.Location))
	}
	if e.Description != "" {
		line("DESCRIPTION:" + escape(e.Description))
	}
	line("END:VEVENT")
	line("END:VCALENDAR")
	return []byte(b.String())
}

func stamp(t time.Time) string { return t.UTC().Format("20060102T150405Z") }

// escaper applies RFC 5545 TEXT escaping.
var escaper = strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\r\n", `\n`, "\n", `\n`)

func escape(s string) string { return escaper.Replace(s) }

// fold wraps content lines at 75 octets without splitting UTF-8 sequences.
func fold(s string) string {
	if len(s) <= 75 {
		return s
	}
	var b strings.Builder
	limit := 75
	for len(s) > limit {
		cut := limit
		for cut > 0 && s[cut]&0xC0 == 0x80 { // don't split a multi-byte rune
			cut--
		}
		b.WriteString(s[:cut])
		b.WriteString("\r\n ")
		s = s[cut:]
		limit = 74 // continuation lines start with a space
	}
	b.WriteString(s)
	return b.String()
}
