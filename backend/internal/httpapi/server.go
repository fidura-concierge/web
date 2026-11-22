package httpapi

import (
	"context"
	"net/http"

	"fidura/backend/internal/catalog"
)

// Server implements the generated StrictServerInterface.
type Server struct {
	catalog *catalog.Catalog
	demo    bool
}

var _ StrictServerInterface = (*Server)(nil)

// NewServer builds the API server.
func NewServer(cat *catalog.Catalog, demo bool) *Server {
	return &Server{catalog: cat, demo: demo}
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
	services := make([]ServiceInfo, 0, len(catalog.Slugs))
	for _, slug := range catalog.Slugs {
		cfg, _ := s.catalog.Services.Get(slug)
		services = append(services, ServiceInfo{Slug: ServiceSlug(slug), Bookable: cfg.Bookable})
	}
	resp := GetCatalog200JSONResponse{
		Demo:     s.demo,
		Timezone: s.catalog.Timezone,
		Services: services,
	}
	if phone := s.catalog.Contact.Phone; phone != "" {
		resp.ContactPhone = &phone
	}
	return resp, nil
}
