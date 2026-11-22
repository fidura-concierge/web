package calendar

import (
	"strings"
	"testing"
	"time"
)

func TestICS(t *testing.T) {
	la, _ := time.LoadLocation("America/Los_Angeles")
	start := time.Date(2026, 11, 23, 9, 0, 0, 0, la)
	out := string(ICS(Event{
		UID:         "abc@fidura",
		Summary:     "Fidura Cleaning",
		Description: "Booking FCG-001001. Arrival window 9:00 AM – 12:00 PM; bring keys, please.",
		Location:    "1234 Example Drive, San Diego, CA 92037",
		Start:       start,
		End:         start.Add(3 * time.Hour),
		Created:     start.Add(-48 * time.Hour),
	}))

	for _, want := range []string{
		"BEGIN:VCALENDAR\r\n",
		"DTSTART:20261123T170000Z\r\n",
		"DTEND:20261123T200000Z\r\n",
		`LOCATION:1234 Example Drive\, San Diego\, CA 92037`,
		`\; bring keys\, please.`,
		"END:VCALENDAR\r\n",
	} {
		if !strings.Contains(strings.ReplaceAll(out, "\r\n ", ""), want) {
			t.Errorf("missing %q in:\n%s", want, out)
		}
	}
	for _, line := range strings.Split(out, "\r\n") {
		if len(line) > 75 {
			t.Errorf("line longer than 75 octets: %q", line)
		}
	}
}
