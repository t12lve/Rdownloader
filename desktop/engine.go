package main

import (
	"bufio"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const AppVersion = "2.2.0"

type HosterPlugin struct {
	ID             string   `json:"id"`
	Name           string   `json:"name"`
	Domains        []string `json:"domains"`
	Category       string   `json:"category"`
	SupportsResume bool     `json:"supports_resume"`
	MaxChunks      int      `json:"max_chunks"`
	SupportsDebrid bool     `json:"supports_debrid"`
	IsDecrypter    bool     `json:"is_decrypter"`
	Enabled        bool     `json:"enabled"`
}

type PackagizerRule struct {
	ID                   string `json:"id"`
	Name                 string `json:"name"`
	Enabled              bool   `json:"enabled"`
	MatchDomain          string `json:"match_domain"`
	MatchExtension       string `json:"match_extension"`
	MatchFilenamePattern string `json:"match_filename_pattern"`
	OnlyArchives         bool   `json:"only_archives"`
	ActionSubfolder      string `json:"action_subfolder"`
	ActionPriority       string `json:"action_priority"`
	ActionAutoExtract    bool   `json:"action_auto_extract"`
	ActionVerifySHA256   bool   `json:"action_verify_sha256"`
	ActionIgnore         bool   `json:"action_ignore"`
}

type LanguageInfo struct {
	Code       string `json:"code"`
	NativeName string `json:"native_name"`
	Dir        string `json:"dir"`
}

type LocalesCatalog struct {
	Languages []LanguageInfo `json:"languages"`
}

type StagedItem struct {
	Filename     string   `json:"filename"`
	HosterName   string   `json:"hoster_name"`
	Mirrors      []string `json:"mirrors"`
	VerifySHA256 bool     `json:"verify_sha256"`
	IsArchive    bool     `json:"is_archive"`
	ArchiveGroup string   `json:"archive_group,omitempty"`
}

type StagedPackage struct {
	Name                 string       `json:"name"`
	DestinationSubfolder string       `json:"destination_subfolder"`
	Priority             string       `json:"priority"`
	AutoExtract          bool         `json:"auto_extract"`
	Items                []StagedItem `json:"items"`
}

type AnalysisReport struct {
	RawURLs                int             `json:"raw_urls"`
	Packages               []StagedPackage `json:"packages"`
	MirrorsMerged          int             `json:"mirrors_merged"`
	ExactDuplicatesRemoved int             `json:"exact_duplicates_removed"`
	IgnoredByRules         int             `json:"ignored_by_rules"`
}

type DownloadResult struct {
	URL          string `json:"url"`
	Destination  string `json:"destination"`
	BytesWritten int64  `json:"bytes_written"`
	ChunksUsed   int    `json:"chunks_used"`
	MirrorsTried int    `json:"mirrors_tried"`
	SHA256       string `json:"sha256"`
}

type BenchmarkProfile struct {
	Name                 string `json:"name"`
	MaxConcurrent        int    `json:"max_concurrent"`
	MaxChunksPerFile     int    `json:"max_chunks_per_file"`
	RecommendedSpeedMBps int    `json:"recommended_speed_mbps"`
}

type BenchmarkReport struct {
	Directory       string             `json:"directory"`
	SequentialMBps  float64            `json:"sequential_mbps"`
	StorageClass    string             `json:"storage_class"`
	Profiles        []BenchmarkProfile `json:"profiles"`
}

type Engine struct {
	Hosters   []HosterPlugin
	Rules     []PackagizerRule
	Languages []LanguageInfo
}

func NewEngine() (*Engine, error) {
	var hosters []HosterPlugin
	if err := json.Unmarshal(embeddedHostersJSON, &hosters); err != nil {
		return nil, fmt.Errorf("load hosters: %w", err)
	}
	var rules []PackagizerRule
	if err := json.Unmarshal(embeddedRulesJSON, &rules); err != nil {
		return nil, fmt.Errorf("load rules: %w", err)
	}
	var locales LocalesCatalog
	if err := json.Unmarshal(embeddedLocalesJSON, &locales); err != nil {
		return nil, fmt.Errorf("load locales: %w", err)
	}
	return &Engine{
		Hosters:   hosters,
		Rules:     rules,
		Languages: locales.Languages,
	}, nil
}

var (
	reURL         = regexp.MustCompile(`https?://[^\s<>"'\)\]]+`)
	reArchivePart = regexp.MustCompile(`(?i)^(.+?)(?:\.part(\d+)\.rar|\.r(\d{2})|\.7z\.(\d{3})|\.zip\.(\d{3}))$`)
	trackingKeys  = map[string]bool{
		"utm_source": true, "utm_medium": true, "utm_campaign": true,
		"utm_term": true, "utm_content": true, "fbclid": true,
		"gclid": true, "dclid": true, "msclkid": true, "yclid": true,
		"ref": true, "mc_cid": true, "mc_eid": true, "igshid": true,
	}
)

func StripTrackingParams(raw string) string {
	cleaned := strings.TrimRight(strings.TrimSpace(raw), ".,;!?")
	parsed, err := url.Parse(cleaned)
	if err != nil {
		return cleaned
	}
	parsed.Fragment = ""
	q := parsed.Query()
	for k := range q {
		lk := strings.ToLower(k)
		if trackingKeys[lk] || strings.HasPrefix(lk, "utm_") {
			q.Del(k)
		}
	}
	parsed.RawQuery = q.Encode()
	return parsed.String()
}

func ExtractFilename(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return "download.bin"
	}
	if fn := parsed.Query().Get("filename"); fn != "" {
		return filepath.Base(fn)
	}
	seg := filepath.Base(parsed.Path)
	if seg == "" || seg == "." || seg == "/" {
		return "download.bin"
	}
	if dec, err := url.PathUnescape(seg); err == nil && dec != "" {
		return dec
	}
	return seg
}

func DetectArchiveGroup(filename string) (string, bool) {
	m := reArchivePart.FindStringSubmatch(filename)
	if len(m) > 1 {
		group := strings.ReplaceAll(strings.TrimSpace(m[1]), "_", " ")
		return group, true
	}
	ext := strings.ToLower(filepath.Ext(filename))
	if ext == ".rar" || ext == ".7z" || ext == ".zip" || ext == ".tar" || ext == ".gz" || ext == ".xz" || ext == ".zst" {
		return strings.TrimSuffix(filename, filepath.Ext(filename)), true
	}
	return "", false
}

func (e *Engine) DetectHoster(rawURL string) HosterPlugin {
	parsed, err := url.Parse(rawURL)
	host := ""
	if err == nil {
		host = strings.ToLower(parsed.Hostname())
	}
	for _, h := range e.Hosters {
		if !h.Enabled {
			continue
		}
		for _, dom := range h.Domains {
			d := strings.ToLower(dom)
			if host == d || strings.HasSuffix(host, "."+d) {
				return h
			}
		}
	}
	if host == "" {
		host = "Direct HTTP"
	}
	return HosterPlugin{
		ID:             "generic_http",
		Name:           host,
		Domains:        []string{host},
		Category:       "Direct HTTP",
		SupportsResume: true,
		MaxChunks:      4,
		Enabled:        true,
	}
}

type RuleOutcome struct {
	Subfolder    string
	Priority     string
	AutoExtract  bool
	VerifySHA256 bool
	Ignore       bool
}

func (e *Engine) EvaluateRules(rawURL, filename string, isArchive bool) RuleOutcome {
	out := RuleOutcome{Priority: "normal"}
	parsed, _ := url.Parse(rawURL)
	host := ""
	if parsed != nil {
		host = strings.ToLower(parsed.Hostname())
	}
	ext := strings.TrimPrefix(strings.ToLower(filepath.Ext(filename)), ".")
	lowerName := strings.ToLower(filename)

	for _, r := range e.Rules {
		if !r.Enabled {
			continue
		}
		if r.OnlyArchives && !isArchive {
			continue
		}
		if r.MatchDomain != "" {
			matched := false
			for _, d := range strings.Split(r.MatchDomain, ",") {
				d = strings.ToLower(strings.TrimSpace(d))
				if d != "" && (host == d || strings.HasSuffix(host, "."+d)) {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		if r.MatchExtension != "" {
			matched := false
			for _, x := range strings.Split(r.MatchExtension, ",") {
				x = strings.ToLower(strings.TrimSpace(x))
				if x != "" && ext == x {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		if r.MatchFilenamePattern != "" {
			re, err := regexp.Compile("(?i)" + r.MatchFilenamePattern)
			if err != nil || !re.MatchString(lowerName) {
				continue
			}
		}
		if r.ActionIgnore {
			out.Ignore = true
			return out
		}
		if r.ActionSubfolder != "" {
			out.Subfolder = r.ActionSubfolder
		}
		if r.ActionPriority != "" && r.ActionPriority != "keep" {
			out.Priority = r.ActionPriority
		}
		if r.ActionAutoExtract {
			out.AutoExtract = true
		}
		if r.ActionVerifySHA256 {
			out.VerifySHA256 = true
		}
	}
	return out
}

func (e *Engine) AnalyzeLinks(rawText string, mergeMirrors bool) AnalysisReport {
	matches := reURL.FindAllString(rawText, -1)
	report := AnalysisReport{
		RawURLs:  len(matches),
		Packages: []StagedPackage{},
	}

	seenExact := map[string]bool{}
	pkgIdx := map[string]int{}
	fileIdx := map[string]struct {
		pIdx int
		iIdx int
	}{}

	for _, raw := range matches {
		clean := StripTrackingParams(raw)
		if seenExact[clean] {
			report.ExactDuplicatesRemoved++
			continue
		}
		seenExact[clean] = true

		filename := ExtractFilename(clean)
		group, isArch := DetectArchiveGroup(filename)
		outcome := e.EvaluateRules(clean, filename, isArch)
		if outcome.Ignore {
			report.IgnoredByRules++
			continue
		}

		hoster := e.DetectHoster(clean)
		normFile := strings.ToLower(filename)
		if mergeMirrors {
			if ref, ok := fileIdx[normFile]; ok {
				report.Packages[ref.pIdx].Items[ref.iIdx].Mirrors = append(
					report.Packages[ref.pIdx].Items[ref.iIdx].Mirrors, clean,
				)
				report.MirrorsMerged++
				continue
			}
		}

		pkgName := group
		if pkgName == "" {
			pkgName = strings.TrimSuffix(filename, filepath.Ext(filename))
			if pkgName == "" {
				pkgName = hoster.Name
			}
		}
		pkgKey := strings.ToLower(pkgName)
		pIdx, exists := pkgIdx[pkgKey]
		if !exists {
			pIdx = len(report.Packages)
			pkgIdx[pkgKey] = pIdx
			report.Packages = append(report.Packages, StagedPackage{
				Name:                 pkgName,
				DestinationSubfolder: outcome.Subfolder,
				Priority:             outcome.Priority,
				AutoExtract:          outcome.AutoExtract,
				Items:                []StagedItem{},
			})
		}
		iIdx := len(report.Packages[pIdx].Items)
		report.Packages[pIdx].Items = append(report.Packages[pIdx].Items, StagedItem{
			Filename:     filename,
			HosterName:   hoster.Name,
			Mirrors:      []string{clean},
			VerifySHA256: outcome.VerifySHA256,
			IsArchive:    isArch,
			ArchiveGroup: group,
		})
		fileIdx[normFile] = struct {
			pIdx int
			iIdx int
		}{pIdx: pIdx, iIdx: iIdx}
	}
	return report
}

func ParseContainerText(content string) []string {
	urls := reURL.FindAllString(content, -1)
	if len(urls) > 0 {
		return urls
	}
	// Try base64-wrapped .dlc / .rsdf payload
	reContent := regexp.MustCompile(`(?is)<content>\s*([A-Za-z0-9+/=\s]+)\s*</content>`)
	candidate := strings.TrimSpace(content)
	if m := reContent.FindStringSubmatch(content); len(m) > 1 {
		candidate = strings.ReplaceAll(strings.TrimSpace(m[1]), "\n", "")
		candidate = strings.ReplaceAll(candidate, "\r", "")
	}
	if decoded, err := base64.StdEncoding.DecodeString(candidate); err == nil {
		return reURL.FindAllString(string(decoded), -1)
	}
	return nil
}

func (e *Engine) DownloadWithFailover(urls []string, outPath string, maxChunks int) (*DownloadResult, error) {
	if len(urls) == 0 {
		return nil, errors.New("aucune URL fournie")
	}
	if maxChunks < 1 {
		maxChunks = 1
	}
	if maxChunks > 16 {
		maxChunks = 16
	}
	setPreventSleep(true)
	defer setPreventSleep(false)

	var lastErr error
	for idx, u := range urls {
		dest := outPath
		if dest == "" {
			dest = ExtractFilename(u)
		}
		res, err := downloadSingleURL(u, dest, maxChunks)
		if err == nil {
			res.MirrorsTried = idx + 1
			return res, nil
		}
		lastErr = err
	}
	return nil, fmt.Errorf("tous les miroirs ont échoué : %w", lastErr)
}

func downloadSingleURL(targetURL, destPath string, maxChunks int) (*DownloadResult, error) {
	client := &http.Client{Timeout: 0}
	headReq, err := http.NewRequest(http.MethodHead, targetURL, nil)
	if err != nil {
		return nil, err
	}
	headReq.Header.Set("User-Agent", "BloodDownloader/"+AppVersion)

	var totalSize int64
	acceptRanges := false
	if headResp, err := client.Do(headReq); err == nil {
		_ = headResp.Body.Close()
		if headResp.StatusCode >= 200 && headResp.StatusCode < 300 {
			if cl := headResp.Header.Get("Content-Length"); cl != "" {
				if n, pErr := strconv.ParseInt(cl, 10, 64); pErr == nil {
					totalSize = n
				}
			}
			acceptRanges = strings.Contains(strings.ToLower(headResp.Header.Get("Accept-Ranges")), "bytes")
		}
	}

	if dir := filepath.Dir(destPath); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, err
		}
	}

	const minChunkThreshold = 2 * 1024 * 1024
	if !acceptRanges || totalSize < minChunkThreshold || maxChunks <= 1 {
		req, err := http.NewRequest(http.MethodGet, targetURL, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "BloodDownloader/"+AppVersion)
		resp, err := client.Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return nil, fmt.Errorf("HTTP %d", resp.StatusCode)
		}
		f, err := os.Create(destPath)
		if err != nil {
			return nil, err
		}
		h := sha256.New()
		n, copyErr := io.Copy(io.MultiWriter(f, h), resp.Body)
		closeErr := f.Close()
		if copyErr != nil {
			return nil, copyErr
		}
		if closeErr != nil {
			return nil, closeErr
		}
		return &DownloadResult{
			URL:          targetURL,
			Destination:  destPath,
			BytesWritten: n,
			ChunksUsed:   1,
			SHA256:       hex.EncodeToString(h.Sum(nil)),
		}, nil
	}

	f, err := os.Create(destPath)
	if err != nil {
		return nil, err
	}
	if err := f.Truncate(totalSize); err != nil {
		_ = f.Close()
		return nil, err
	}

	chunkSize := (totalSize + int64(maxChunks) - 1) / int64(maxChunks)
	var wg sync.WaitGroup
	errCh := make(chan error, maxChunks)

	for i := 0; i < maxChunks; i++ {
		start := int64(i) * chunkSize
		if start >= totalSize {
			break
		}
		end := start + chunkSize - 1
		if end >= totalSize {
			end = totalSize - 1
		}
		wg.Add(1)
		go func(s, e int64) {
			defer wg.Done()
			req, err := http.NewRequest(http.MethodGet, targetURL, nil)
			if err != nil {
				errCh <- err
				return
			}
			req.Header.Set("User-Agent", "BloodDownloader/"+AppVersion)
			req.Header.Set("Range", fmt.Sprintf("bytes=%d-%d", s, e))
			resp, err := client.Do(req)
			if err != nil {
				errCh <- err
				return
			}
			defer resp.Body.Close()
			if resp.StatusCode != http.StatusPartialContent && resp.StatusCode != http.StatusOK {
				errCh <- fmt.Errorf("chunk %d-%d HTTP %d", s, e, resp.StatusCode)
				return
			}
			buf := make([]byte, 64*1024)
			offset := s
			for {
				n, rErr := resp.Body.Read(buf)
				if n > 0 {
					if _, wErr := f.WriteAt(buf[:n], offset); wErr != nil {
						errCh <- wErr
						return
					}
					offset += int64(n)
				}
				if rErr == io.EOF {
					break
				}
				if rErr != nil {
					errCh <- rErr
					return
				}
			}
		}(start, end)
	}
	wg.Wait()
	close(errCh)
	if err := f.Close(); err != nil {
		return nil, err
	}
	for err := range errCh {
		if err != nil {
			return nil, err
		}
	}

	hashFile, err := os.Open(destPath)
	if err != nil {
		return nil, err
	}
	defer hashFile.Close()
	h := sha256.New()
	if _, err := io.Copy(h, hashFile); err != nil {
		return nil, err
	}
	return &DownloadResult{
		URL:          targetURL,
		Destination:  destPath,
		BytesWritten: totalSize,
		ChunksUsed:   maxChunks,
		SHA256:       hex.EncodeToString(h.Sum(nil)),
	}, nil
}

func RunStorageBenchmark(dir string) (*BenchmarkReport, error) {
	if dir == "" {
		dir = os.TempDir()
	}
	tmpPath := filepath.Join(dir, fmt.Sprintf(".blooddownloader_bench_%d.tmp", time.Now().UnixNano()))
	payload := make([]byte, 8*1024*1024)
	for i := range payload {
		payload[i] = byte((i * 31) & 0xff)
	}
	start := time.Now()
	if err := os.WriteFile(tmpPath, payload, 0o600); err != nil {
		return nil, err
	}
	_, err := os.ReadFile(tmpPath)
	_ = os.Remove(tmpPath)
	if err != nil {
		return nil, err
	}
	elapsed := time.Since(start).Seconds()
	if elapsed < 0.001 {
		elapsed = 0.001
	}
	mbps := (16.0) / elapsed // 8 MB write + 8 MB read
	cls := "HDD / Standard"
	maxConc, maxChunks := 3, 6
	if mbps >= 350 {
		cls = "NVMe SSD"
		maxConc, maxChunks = 6, 12
	} else if mbps >= 120 {
		cls = "SATA SSD"
		maxConc, maxChunks = 4, 8
	}
	return &BenchmarkReport{
		Directory:      dir,
		SequentialMBps: mbps,
		StorageClass:   cls,
		Profiles: []BenchmarkProfile{
			{Name: "Discret", MaxConcurrent: 2, MaxChunksPerFile: 4, RecommendedSpeedMBps: 25},
			{Name: "Moyen", MaxConcurrent: maxConc - 1, MaxChunksPerFile: maxChunks - 2, RecommendedSpeedMBps: 80},
			{Name: "Max", MaxConcurrent: maxConc, MaxChunksPerFile: maxChunks, RecommendedSpeedMBps: 0},
		},
	}, nil
}

// ─── MCP JSON-RPC 2.0 STDIO SERVER ───

type mcpRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      any             `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

func (e *Engine) HandleMCPMessage(rawLine string) (string, bool) {
	var req mcpRequest
	if err := json.Unmarshal([]byte(rawLine), &req); err != nil {
		return `{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Invalid JSON"}}`, true
	}
	if req.Method == "notifications/initialized" {
		return "", false
	}

	writeResp := func(result any) string {
		b, _ := json.Marshal(map[string]any{
			"jsonrpc": "2.0",
			"id":      req.ID,
			"result":  result,
		})
		return string(b)
	}

	switch req.Method {
	case "initialize":
		return writeResp(map[string]any{
			"protocolVersion": "2025-03-26",
			"serverInfo": map[string]string{
				"name":    "blooddownloader-mcp",
				"version": AppVersion,
			},
			"capabilities": map[string]any{
				"tools":     map[string]any{},
				"resources": map[string]any{},
			},
		}), true

	case "tools/list":
		return writeResp(map[string]any{
			"tools": []map[string]string{
				{"name": "blooddownloader_analyze_links", "description": "Analyse et regroupe intelligemment des URLs (déduplication, miroirs, archives)"},
				{"name": "blooddownloader_list_hosters", "description": "Interroge le registre complet des 149 hébergeurs"},
				{"name": "blooddownloader_test_packagizer", "description": "Évalue une URL contre les règles Packagizer"},
				{"name": "blooddownloader_parse_container", "description": "Extrait les liens d'un conteneur JDownloader (.crawljob, .meta4, .dlc)"},
				{"name": "blooddownloader_benchmark_profiles", "description": "Calibre les profils Discret / Moyen / Max sur le disque local"},
				{"name": "blooddownloader_languages", "description": "Liste les 20 langues prises en charge (incluant RTL)"},
			},
		}), true

	case "resources/list":
		return writeResp(map[string]any{
			"resources": []map[string]string{
				{"uri": "blooddownloader://hosters/registry", "name": "Registre 149 hébergeurs", "mimeType": "application/json"},
				{"uri": "blooddownloader://packagizer/rules", "name": "Règles Packagizer", "mimeType": "application/json"},
			},
		}), true

	case "resources/read":
		var params struct {
			URI string `json:"uri"`
		}
		_ = json.Unmarshal(req.Params, &params)
		if params.URI == "blooddownloader://hosters/registry" {
			return writeResp(map[string]any{
				"contents": []map[string]string{{"uri": params.URI, "mimeType": "application/json", "text": string(embeddedHostersJSON)}},
			}), true
		}
		if params.URI == "blooddownloader://packagizer/rules" {
			return writeResp(map[string]any{
				"contents": []map[string]string{{"uri": params.URI, "mimeType": "application/json", "text": string(embeddedRulesJSON)}},
			}), true
		}

	case "tools/call":
		var params struct {
			Name      string         `json:"name"`
			Arguments map[string]any `json:"arguments"`
		}
		_ = json.Unmarshal(req.Params, &params)
		var out any
		switch params.Name {
		case "blooddownloader_analyze_links":
			txt, _ := params.Arguments["text"].(string)
			out = e.AnalyzeLinks(txt, true)
		case "blooddownloader_list_hosters":
			q, _ := params.Arguments["query"].(string)
			out = e.FilterHosters(q)
		case "blooddownloader_test_packagizer":
			u, _ := params.Arguments["url"].(string)
			fn := ExtractFilename(u)
			_, isArch := DetectArchiveGroup(fn)
			out = e.EvaluateRules(u, fn, isArch)
		case "blooddownloader_parse_container":
			c, _ := params.Arguments["content"].(string)
			out = e.AnalyzeLinks(strings.Join(ParseContainerText(c), "\n"), true)
		case "blooddownloader_benchmark_profiles":
			d, _ := params.Arguments["directory"].(string)
			rep, _ := RunStorageBenchmark(d)
			out = rep
		case "blooddownloader_languages":
			out = e.Languages
		default:
			b, _ := json.Marshal(map[string]any{
				"jsonrpc": "2.0",
				"id":      req.ID,
				"error":   map[string]any{"code": -32601, "message": "Unknown tool"},
			})
			return string(b), true
		}
		pretty, _ := json.Marshal(out)
		return writeResp(map[string]any{
			"content": []map[string]string{{"type": "text", "text": string(pretty)}},
		}), true
	}

	b, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      req.ID,
		"error":   map[string]any{"code": -32601, "message": "Method not found"},
	})
	return string(b), true
}

func (e *Engine) FilterHosters(query string) []HosterPlugin {
	q := strings.ToLower(strings.TrimSpace(query))
	out := make([]HosterPlugin, 0, len(e.Hosters))
	for _, h := range e.Hosters {
		if q == "" || strings.Contains(strings.ToLower(h.Name), q) || strings.Contains(strings.ToLower(h.Category), q) {
			out = append(out, h)
			continue
		}
		for _, d := range h.Domains {
			if strings.Contains(strings.ToLower(d), q) {
				out = append(out, h)
				break
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

func (e *Engine) ServeMCPStdio(r io.Reader, w io.Writer) error {
	scanner := bufio.NewScanner(r)
	scanner.Buffer(make([]byte, 1024*1024), 10*1024*1024)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		resp, shouldWrite := e.HandleMCPMessage(line)
		if shouldWrite {
			if _, err := fmt.Fprintln(w, resp); err != nil {
				return err
			}
		}
	}
	return scanner.Err()
}
