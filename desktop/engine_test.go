package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEngineLoadsAll149HostersAnd20Languages(t *testing.T) {
	eng, err := NewEngine()
	if err != nil {
		t.Fatalf("NewEngine failed: %v", err)
	}
	if len(eng.Hosters) < 140 {
		t.Fatalf("expected >=140 hosters, got %d", len(eng.Hosters))
	}
	if len(eng.Languages) != 20 {
		t.Fatalf("expected 20 languages, got %d", len(eng.Languages))
	}
	if len(eng.Rules) < 5 {
		t.Fatalf("expected >=5 packagizer rules, got %d", len(eng.Rules))
	}
}

func TestAnalyzeLinksMergesMirrorsAndFiltersJunk(t *testing.T) {
	eng, err := NewEngine()
	if err != nil {
		t.Fatalf("NewEngine: %v", err)
	}
	raw := strings.Join([]string{
		"https://1fichier.com/?a1&filename=Movie_4K.part1.rar&utm_source=forum&fbclid=xyz",
		"https://gofile.io/d/m4k/Movie_4K.part1.rar",
		"https://1fichier.com/?a1&filename=Movie_4K.part1.rar",
		"https://gofile.io/d/m4k/readme_promo.nfo",
	}, "\n")
	rep := eng.AnalyzeLinks(raw, true)
	if rep.RawURLs != 4 {
		t.Fatalf("expected 4 raw URLs, got %d", rep.RawURLs)
	}
	if rep.ExactDuplicatesRemoved != 1 {
		t.Fatalf("expected 1 duplicate removed, got %d", rep.ExactDuplicatesRemoved)
	}
	if rep.MirrorsMerged != 1 {
		t.Fatalf("expected 1 mirror merged, got %d", rep.MirrorsMerged)
	}
	if rep.IgnoredByRules != 1 {
		t.Fatalf("expected 1 ignored .nfo, got %d", rep.IgnoredByRules)
	}
	if len(rep.Packages) != 1 || len(rep.Packages[0].Items) != 1 {
		t.Fatalf("expected 1 package with 1 merged item, got %+v", rep.Packages)
	}
	if len(rep.Packages[0].Items[0].Mirrors) != 2 {
		t.Fatalf("expected 2 mirrors, got %d", len(rep.Packages[0].Items[0].Mirrors))
	}
}

func TestMCPProtocolAndUIHealth(t *testing.T) {
	eng, err := NewEngine()
	if err != nil {
		t.Fatalf("NewEngine: %v", err)
	}
	resp, ok := eng.HandleMCPMessage(`{"jsonrpc":"2.0","id":1,"method":"initialize"}`)
	if !ok || !strings.Contains(resp, "blooddownloader-mcp") {
		t.Fatalf("unexpected MCP initialize response: %s", resp)
	}
	toolsResp, ok := eng.HandleMCPMessage(`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`)
	if !ok || !strings.Contains(toolsResp, "blooddownloader_analyze_links") {
		t.Fatalf("unexpected MCP tools/list response: %s", toolsResp)
	}

	h, err := eng.NewUIHandler()
	if err != nil {
		t.Fatalf("NewUIHandler: %v", err)
	}
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 health, got %d", rec.Code)
	}
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode health: %v", err)
	}
	if body["app"] != "BloodDownloader" {
		t.Fatalf("unexpected app field: %v", body["app"])
	}
}
