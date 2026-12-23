package main

import (
	"embed"
	"io/fs"
)

//go:embed all:webdist
var embeddedWebFS embed.FS

//go:embed assets/hosters_registry.json
var embeddedHostersJSON []byte

//go:embed assets/packagizer_rules.json
var embeddedRulesJSON []byte

//go:embed assets/locales.json
var embeddedLocalesJSON []byte

func webDistFS() (fs.FS, error) {
	return fs.Sub(embeddedWebFS, "webdist")
}
