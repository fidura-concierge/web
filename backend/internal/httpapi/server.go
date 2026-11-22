package httpapi

import (
	"context"
	"net/http"

	"fidura/backend/internal/availability"
	"fidura/backend/internal/catalog"
)

// Server implements the generated StrictServerInterface.
type Server struct {
	catalog  *catalog.Catalog
	public   Catalog // GET /catalog; the catalog doesn't change while running
	planner  *availability.Planner
	bookings BookingStore
}

var _ StrictServerInterface = (*Server)(nil)

// NewServer builds the API server.
func NewServer(cat *catalog.Catalog, planner *availability.Planner, bookings BookingStore) *Server {
	return &Server{catalog: cat, public: publicCatalog(cat), planner: planner, bookings: bookings}
}

// Handler returns the full HTTP handler: /healthz, the API under /api, and the
// shared middleware.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})

	strict := NewStrictHandlerWithOptions(s, nil, StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  requestError,
		ResponseErrorHandlerFunc: writeError,
	})
	HandlerWithOptions(strict, StdHTTPServerOptions{
		BaseURL:          "/api",
		BaseRouter:       mux,
		ErrorHandlerFunc: requestError,
	})

	// Anything else under /api is a JSON 404 rather than Go's plain-text one.
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeProblem(w, NotFound("route_not_found", "No API route for "+r.Method+" "+r.URL.Path))
	})

	return withRequestID(withRecover(withLogging(mux)))
}

// GetCatalog returns the public view of the catalog.
func (s *Server) GetCatalog(_ context.Context, _ GetCatalogRequestObject) (GetCatalogResponseObject, error) {
	return GetCatalog200JSONResponse(s.public), nil
}

func publicCatalog(c *catalog.Catalog) Catalog {
	services := make([]ServiceInfo, 0, len(catalog.Slugs))
	for _, slug := range catalog.Slugs {
		cfg, _ := c.Services.Get(slug)
		services = append(services, ServiceInfo{Slug: ServiceSlug(slug), Bookable: cfg.Bookable})
	}
	cleaning := c.Services.Cleaning
	out := Catalog{
		Demo:         true, // PoC: prices and availability are demo data
		Timezone:     c.Timezone,
		ServiceState: c.ServiceArea.State,
		Services:     services,
		Cleaning: CleaningCatalog{
			AddOnsEnabled:             cleaning.AddOnsEnabled,
			RotatingDeepPerVisitCents: int64(cleaning.Pricing.RotatingDeepPerVisit) * 100,
		},
		HomeOrganization:    hourlyCatalog(c.Services.HomeOrganization),
		HouseholdManagement: hourlyCatalog(c.Services.HouseholdManagement),
		Concierge:           hourlyCatalog(c.Services.Concierge),
		HomeWatch:           homeWatchCatalog(c.Services.HomeWatch),
		HomeCare:            homeCareCatalog(c.Services.HomeCare),
	}
	if phone := c.Contact.Phone; phone != "" {
		out.ContactPhone = &phone
	}
	return out
}

func hourlyCatalog(h catalog.HourlyConfig) HourlyCatalog {
	return HourlyCatalog{HourOptions: h.HourOptions, MinimumHours: h.MinimumHours()}
}

func homeWatchCatalog(h catalog.HomeWatchConfig) HomeWatchCatalog {
	plans := make([]HomeWatchPlanInfo, len(h.Plans))
	for i, p := range h.Plans {
		plans[i] = HomeWatchPlanInfo{
			Id:                HomeWatchPlan(p.ID),
			Name:              p.Name,
			MonthlyPriceCents: int64(p.Monthly) * 100,
			StartingAt:        p.StartingAt,
			RequiresReview:    p.RequiresReview,
		}
	}
	return HomeWatchCatalog{Plans: plans}
}

func homeCareCatalog(h catalog.HomeCareConfig) HomeCareCatalog {
	pkgs := make([]CarePackageInfo, len(h.Packages))
	for i, p := range h.Packages {
		pkgs[i] = CarePackageInfo{Id: CarePackage(p.ID), Name: p.Name, Summary: p.Summary, Placeholder: p.Placeholder}
	}
	return HomeCareCatalog{HourOptions: h.HourOptions, DaysPerWeekOptions: h.DaysPerWeekOptions, Packages: pkgs}
}
