package catalog

import "fmt"

// HomeWatchConfig configures Home Watch: a standalone price per one-time
// visit type and named ongoing plans billed monthly in advance.
type HomeWatchConfig struct {
	Service `yaml:",inline"`
	// OneTime is the standalone price per visit type (whole dollars). It is not
	// the "additional visit" rate of an ongoing plan.
	OneTime      map[string]int  `yaml:"oneTime"`
	VisitMinutes int             `yaml:"visitMinutes"`
	Plans        []HomeWatchPlan `yaml:"plans"`
}

// HomeWatchPlan is one ongoing plan.
type HomeWatchPlan struct {
	ID      string `yaml:"id"`
	Name    string `yaml:"name"`
	Monthly int    `yaml:"monthly"`
	// StartingAt marks a "from" price (custom plans).
	StartingAt bool `yaml:"startingAt"`
	// RequiresReview means Fidura reviews the request before confirming.
	RequiresReview bool `yaml:"requiresReview"`
}

// Plan finds a plan by ID.
func (h HomeWatchConfig) Plan(id string) (HomeWatchPlan, bool) {
	for _, p := range h.Plans {
		if p.ID == id {
			return p, true
		}
	}
	return HomeWatchPlan{}, false
}

func (h HomeWatchConfig) validate() []error {
	const path = "services.home-watch"
	errs := requireKeys(path+".oneTime", h.OneTime, "routine", "pre-arrival", "post-departure", "post-storm")
	if h.VisitMinutes <= 0 {
		errs = append(errs, fmt.Errorf("%s.visitMinutes must be positive", path))
	}
	seen := map[string]bool{}
	for _, p := range h.Plans {
		if p.ID == "" || p.Name == "" || p.Monthly <= 0 || seen[p.ID] {
			errs = append(errs, fmt.Errorf("%s.plans: each plan needs a unique id, a name and a positive monthly price", path))
			break
		}
		seen[p.ID] = true
	}
	for _, id := range []string{"essential", "complete", "signature", "estate"} {
		if !seen[id] {
			errs = append(errs, fmt.Errorf("%s.plans: missing %q", path, id))
		}
	}
	return errs
}
