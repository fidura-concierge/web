package catalog

import (
	"strings"
	"testing"
)

func TestEmbeddedCatalogLoads(t *testing.T) {
	c, err := Load("")
	if err != nil {
		t.Fatalf("embedded catalog: %v", err)
	}
	if c.Location() == nil || c.Location().String() != "America/Los_Angeles" {
		t.Errorf("location = %v, want America/Los_Angeles", c.Location())
	}
	for _, slug := range Slugs {
		if _, ok := c.Services.Get(slug); !ok {
			t.Errorf("service %q missing", slug)
		}
	}
}

func TestServesZIP(t *testing.T) {
	c, err := Load("")
	if err != nil {
		t.Fatal(err)
	}
	c.ServiceArea.ZIPPrefixes = []string{"920", "92130"}
	cases := map[string]bool{
		"92067":  true,
		"92130":  true,
		"92131":  false,
		"90210":  false,
		"9206":   false,
		"920677": false,
		"abcde":  false,
		"":       false,
	}
	for zip, want := range cases {
		if got := c.ServesZIP(zip); got != want {
			t.Errorf("ServesZIP(%q) = %v, want %v", zip, got, want)
		}
	}
}

func TestParseRejects(t *testing.T) {
	cases := map[string]struct{ yaml, wantErr string }{
		"unknown key": {
			yaml:    "timezone: UTC\nserviceArea: {zipPrefixes: ['9']}\nsurprise: 1\n",
			wantErr: "field surprise not found",
		},
		"bad timezone": {
			yaml:    "timezone: Mars/Olympus\nserviceArea: {zipPrefixes: ['9']}\n",
			wantErr: "not a valid IANA zone",
		},
		"no service area": {
			yaml:    "timezone: UTC\n",
			wantErr: "zipPrefixes must not be empty",
		},
		"bad phone": {
			yaml:    "timezone: UTC\ncontact: {phone: '858-555-0100'}\nserviceArea: {zipPrefixes: ['9']}\n",
			wantErr: "must be E.164",
		},
		"bad window": {
			yaml:    "timezone: UTC\navailability: {windows: [{start: '12:00', end: '09:00'}]}\n",
			wantErr: "want HH:MM start before end",
		},
		"unknown weekday": {
			yaml:    "timezone: UTC\navailability: {closedWeekdays: [funday]}\n",
			wantErr: "unknown day",
		},
		"missing capacity": {
			yaml:    "timezone: UTC\n",
			wantErr: "services.concierge.capacityPerSlot must be",
		},
		"missing cleaning price": {
			yaml:    "timezone: UTC\nservices: {cleaning: {pricing: {base: {standard: 1}}}}\n",
			wantErr: `services.cleaning.pricing.base: missing "deep"`,
		},
		"bad prefix": {
			yaml:    "timezone: UTC\nserviceArea: {zipPrefixes: ['92a']}\n",
			wantErr: "is not 1-5 digits",
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := Parse([]byte(tc.yaml))
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("err = %v, want containing %q", err, tc.wantErr)
			}
		})
	}
}
