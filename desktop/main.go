package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"runtime"
	"strconv"
	"strings"
)

func printHelp() {
	fmt.Printf(`BloodDownloader v%s (%s/%s) — Gestionnaire de téléchargements natif

USAGE:
  blooddownloader [commande] [options]
  (sans argument : ouvre l'interface graphique BloodDownloader en local)

COMMANDES:
  ui [--port 34780] [--no-browser]
      Lance l'interface locale BloodDownloader avec moteur natif intégré.

  analyze [--json] [--no-merge] [texte|fichier...]
      Analyse des liens bruts (ou stdin) : supprime les traqueurs, déduplique,
      fusionne les miroirs, regroupe les archives et applique Packagizer.

  download [--out FICHIER] [--chunks N] <url> [miroir2...]
      Télécharge un fichier en segments HTTP Range parallèles avec bascule
      automatique sur les miroirs et empreinte SHA-256.

  open <fichier.dlc|.crawljob|.meta4|.ccf|.rsdf|.jdc> [--json]
  --open-container <fichier>
      Charge un conteneur JDownloader et analyse ses liens.

  hosters [recherche]
      Interroge le registre complet des 149 hébergeurs intégrés.

  languages
      Liste les 20 langues prises en charge (incluant RTL).

  benchmark [dossier]
      Mesure le stockage local et calibre les profils Discret / Moyen / Max.

  --mcp
      Démarre le serveur MCP JSON-RPC 2.0 sur stdio (Claude Desktop / Cursor).

  --version, -V     Affiche la version
  --help, -h        Affiche cette aide
`, AppVersion, runtime.GOOS, runtime.GOARCH)
}

func main() {
	engine, err := NewEngine()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Erreur initialisation BloodDownloader : %v\n", err)
		os.Exit(1)
	}

	args := os.Args[1:]
	if len(args) == 0 {
		if err := engine.RunDesktopUI(34780, true); err != nil {
			fmt.Fprintf(os.Stderr, "Erreur interface locale : %v\n", err)
			os.Exit(1)
		}
		return
	}

	cmd := args[0]
	rest := args[1:]

	switch cmd {
	case "--version", "-V":
		fmt.Printf("BloodDownloader %s (native %s/%s)\n", AppVersion, runtime.GOOS, runtime.GOARCH)
	case "--help", "-h", "help":
		printHelp()
	case "--mcp":
		if err := engine.ServeMCPStdio(os.Stdin, os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "Erreur MCP : %v\n", err)
			os.Exit(1)
		}
	case "ui":
		port := 34780
		openBrowser := true
		for i := 0; i < len(rest); i++ {
			switch rest[i] {
			case "--no-browser":
				openBrowser = false
			case "--port":
				if i+1 < len(rest) {
					if p, pErr := strconv.Atoi(rest[i+1]); pErr == nil {
						port = p
					}
					i++
				}
			}
		}
		if err := engine.RunDesktopUI(port, openBrowser); err != nil {
			fmt.Fprintf(os.Stderr, "Erreur interface : %v\n", err)
			os.Exit(1)
		}
	case "hosters":
		query := strings.Join(rest, " ")
		matched := engine.FilterHosters(query)
		fmt.Printf("BloodDownloader — Catalogue d'hébergeurs (%d affichés / %d au total)\n", len(matched), len(engine.Hosters))
		for _, h := range matched {
			fmt.Printf("  %-24s [%s] %s\n", h.Name, h.Category, strings.Join(h.Domains, ", "))
		}
	case "languages":
		fmt.Printf("BloodDownloader — %d langues prises en charge :\n", len(engine.Languages))
		for _, l := range engine.Languages {
			fmt.Printf("  %-6s %-22s (%s)\n", l.Code, l.NativeName, strings.ToUpper(l.Dir))
		}
	case "benchmark":
		dir := ""
		if len(rest) > 0 {
			dir = rest[0]
		}
		rep, err := RunStorageBenchmark(dir)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Erreur benchmark : %v\n", err)
			os.Exit(1)
		}
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		_ = enc.Encode(rep)
	case "analyze":
		asJSON := false
		merge := true
		var parts []string
		for _, a := range rest {
			switch a {
			case "--json":
				asJSON = true
			case "--no-merge":
				merge = false
			default:
				if data, err := os.ReadFile(a); err == nil {
					parts = append(parts, string(data))
				} else {
					parts = append(parts, a)
				}
			}
		}
		if len(parts) == 0 {
			data, _ := io.ReadAll(os.Stdin)
			parts = append(parts, string(data))
		}
		report := engine.AnalyzeLinks(strings.Join(parts, "\n"), merge)
		if asJSON {
			enc := json.NewEncoder(os.Stdout)
			enc.SetIndent("", "  ")
			_ = enc.Encode(report)
			return
		}
		fmt.Printf("BloodDownloader LinkGrabber — %d URLs | %d paquet(s) | %d miroir(s) fusionné(s) | %d doublon(s) | %d ignoré(s)\n",
			report.RawURLs, len(report.Packages), report.MirrorsMerged, report.ExactDuplicatesRemoved, report.IgnoredByRules)
		for _, pkg := range report.Packages {
			dest := pkg.DestinationSubfolder
			if dest == "" {
				dest = "Téléchargements"
			}
			fmt.Printf("▸ %s [%s · priorité %s]\n", pkg.Name, dest, pkg.Priority)
			for _, it := range pkg.Items {
				fmt.Printf("    - %s (%s, %d miroir(s))\n", it.Filename, it.HosterName, len(it.Mirrors))
			}
		}
	case "open", "--open-container":
		if len(rest) == 0 {
			fmt.Fprintln(os.Stderr, "Usage : blooddownloader open <fichier.dlc|.crawljob|.meta4>")
			os.Exit(1)
		}
		data, err := os.ReadFile(rest[0])
		if err != nil {
			fmt.Fprintf(os.Stderr, "Impossible de lire %s : %v\n", rest[0], err)
			os.Exit(1)
		}
		urls := ParseContainerText(string(data))
		report := engine.AnalyzeLinks(strings.Join(urls, "\n"), true)
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		_ = enc.Encode(report)
	case "download":
		outPath := ""
		chunks := 8
		var urls []string
		for i := 0; i < len(rest); i++ {
			switch rest[i] {
			case "--out", "-o":
				if i+1 < len(rest) {
					outPath = rest[i+1]
					i++
				}
			case "--chunks", "-c":
				if i+1 < len(rest) {
					if n, err := strconv.Atoi(rest[i+1]); err == nil {
						chunks = n
					}
					i++
				}
			default:
				urls = append(urls, rest[i])
			}
		}
		res, err := engine.DownloadWithFailover(urls, outPath, chunks)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Échec téléchargement : %v\n", err)
			os.Exit(1)
		}
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		_ = enc.Encode(res)
	default:
		fmt.Fprintf(os.Stderr, "Commande inconnue : %s\n", cmd)
		printHelp()
		os.Exit(2)
	}
}
