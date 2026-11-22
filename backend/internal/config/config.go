// Package config reads server settings from the environment.
package config

import "os"

// Config holds all settings. Zero values are never valid; use FromEnv.
type Config struct {
	Port        string
	DatabaseURL string
	// CatalogPath overrides the embedded catalog.yaml when set.
	CatalogPath string
}

// FromEnv builds a Config from environment variables.
//
//	PORT          listen port (default 8080)
//	DATABASE_URL  Postgres connection string
//	CATALOG_PATH  optional catalog file overriding the embedded one
func FromEnv() Config {
	return Config{
		Port:        envOr("PORT", "8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		CatalogPath: os.Getenv("CATALOG_PATH"),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
