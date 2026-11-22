// Package config reads server settings from the environment.
package config

import (
	"fmt"
	"os"
)

// Mode is the runtime mode of the server.
type Mode string

const (
	// ModeDemo serves demo prices and availability; the UI labels it as such.
	ModeDemo Mode = "demo"
	// ModeLive is reserved for real integrations. Not used during the PoC.
	ModeLive Mode = "live"
)

// Config holds all settings. Zero values are never valid; use FromEnv.
type Config struct {
	Port        string
	DatabaseURL string
	Mode        Mode
	// CatalogPath overrides the embedded catalog.yaml when set.
	CatalogPath string
}

// Demo reports whether the server runs on demo data.
func (c Config) Demo() bool { return c.Mode == ModeDemo }

// FromEnv builds a Config from environment variables.
//
//	PORT          listen port (default 8080)
//	DATABASE_URL  Postgres connection string
//	APP_MODE      demo (default) or live
//	CATALOG_PATH  optional catalog file overriding the embedded one
func FromEnv() (Config, error) {
	c := Config{
		Port:        envOr("PORT", "8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		Mode:        Mode(envOr("APP_MODE", string(ModeDemo))),
		CatalogPath: os.Getenv("CATALOG_PATH"),
	}
	switch c.Mode {
	case ModeDemo, ModeLive:
	default:
		return Config{}, fmt.Errorf("APP_MODE must be %q or %q, got %q", ModeDemo, ModeLive, c.Mode)
	}
	return c, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
