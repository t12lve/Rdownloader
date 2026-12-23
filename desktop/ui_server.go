package main

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"syscall"
)

func (e *Engine) NewUIHandler() (http.Handler, error) {
	dist, err := webDistFS()
	if err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	fileServer := http.FileServer(http.FS(dist))

	mux.HandleFunc("/api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"app":      "BloodDownloader",
			"version":  AppVersion,
			"os":       runtime.GOOS,
			"arch":     runtime.GOARCH,
			"hosters":  len(e.Hosters),
			"rules":    len(e.Rules),
			"native":   true,
		})
	})

	mux.HandleFunc("/api/hosters", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		q := r.URL.Query().Get("q")
		_ = json.NewEncoder(w).Encode(e.FilterHosters(q))
	})

	mux.HandleFunc("/api/analyze", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST required", http.StatusMethodNotAllowed)
			return
		}
		var payload struct {
			Text         string `json:"text"`
			MergeMirrors *bool  `json:"mergeMirrors"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			http.Error(w, "invalid json", http.StatusBadRequest)
			return
		}
		merge := true
		if payload.MergeMirrors != nil {
			merge = *payload.MergeMirrors
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(e.AnalyzeLinks(payload.Text, merge))
	})

	mux.HandleFunc("/api/download", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST required", http.StatusMethodNotAllowed)
			return
		}
		var payload struct {
			URLs   []string `json:"urls"`
			Out    string   `json:"out"`
			Chunks int      `json:"chunks"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			http.Error(w, "invalid json", http.StatusBadRequest)
			return
		}
		if payload.Chunks == 0 {
			payload.Chunks = 8
		}
		res, err := e.DownloadWithFailover(payload.URLs, payload.Out, payload.Chunks)
		if err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadGateway)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(res)
	})

	mux.Handle("/", fileServer)
	return mux, nil
}

func (e *Engine) RunDesktopUI(port int, openBrowser bool) error {
	handler, err := e.NewUIHandler()
	if err != nil {
		return err
	}
	addr := fmt.Sprintf("127.0.0.1:%d", port)
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		ln, err = net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			return err
		}
	}
	url := fmt.Sprintf("http://%s/", ln.Addr().String())
	fmt.Printf("BloodDownloader %s (%s/%s) prêt sur %s\n", AppVersion, runtime.GOOS, runtime.GOARCH, url)

	if openBrowser {
		go openDesktopWindow(url)
	}

	srv := &http.Server{Handler: handler}
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-sigCh
		_ = srv.Close()
	}()

	err = srv.Serve(ln)
	if err == http.ErrServerClosed {
		return nil
	}
	return err
}
