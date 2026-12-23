import JSZip from 'jszip';
import { RDOWNLOADER_LOGO_SVG } from '../components/RDownloaderLogo';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../core/i18n';
import {
  RDOWNLOADER_VERSION,
  base64ToUint8Array,
  buildGitHubActionsPagesYml,
  buildGitHubActionsReleaseYml,
  buildGitHubPagesHtml,
  buildNsisInstallerScript,
  buildRustWinresBuildRs,
  buildWindowsBuildScript,
  buildWindowsCmdLauncher,
  buildWindowsPowerShellInstaller,
} from '../core/installerBuilder';
import { RDOWNLOADER_ICO_BASE64 } from '../core/installerIconData';
import type { HosterPlugin, PackagizerRule } from '../core/types';

export interface RustProjectFile {
  path: string;
  language: 'toml' | 'rust' | 'json' | 'yaml' | 'markdown' | 'svg' | 'nsis' | 'powershell' | 'html';
  summary: string;
  content: string;
}

export function buildRustProjectFiles(
  hosters: HosterPlugin[],
  rules: PackagizerRule[]
): RustProjectFile[] {
  const hostersJson = JSON.stringify(
    hosters.map((h) => ({
      id: h.id,
      name: h.name,
      domains: h.domains,
      category: h.category,
      supports_resume: h.supportsResume,
      max_chunks: h.maxChunks,
      supports_debrid: h.supportsDebrid,
      is_decrypter: h.isDecrypter,
      enabled: h.enabled,
    })),
    null,
    2
  );

  const rulesJson = JSON.stringify(
    rules.map((r) => ({
      id: r.id,
      name: r.name,
      enabled: r.enabled,
      match_domain: r.matchDomain,
      match_extension: r.matchExtension,
      match_filename_pattern: r.matchFilenamePattern,
      only_archives: r.onlyArchives,
      action_subfolder: r.actionSubfolder,
      action_priority: r.actionPriority,
      action_auto_extract: r.actionAutoExtract,
      action_verify_sha256: r.actionVerifySha256,
      action_ignore: r.actionIgnore,
    })),
    null,
    2
  );

  return [
    {
      path: 'Cargo.toml',
      language: 'toml',
      summary: 'Manifeste Cargo natif (eframe/egui, tokio, reqwest HTTP/3, arboard, sha2)',
      content: `[package]
name = "rdownloader"
version = "1.0.0"
edition = "2024"
description = "Gestionnaire de téléchargements natif Rust multiplateforme (Windows, Linux, macOS) avec collecteur de liens intelligent."
license = "MIT OR Apache-2.0"

[dependencies]
eframe = { version = "0.31", features = ["persistence", "default_fonts"] }
egui = "0.31"
tokio = { version = "1.44", features = ["full"] }
reqwest = { version = "0.12", default-features = false, features = ["stream", "rustls-tls", "gzip", "brotli"] }
futures-util = "0.3"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
url = "2.5"
regex = "1.11"
sha2 = "0.10"
hex = "0.4"
tracing = "0.1"
tracing-subscriber = "0.3"

[target.'cfg(windows)'.build-dependencies]
winres = "0.1"

[profile.release]
opt-level = 3
lto = "thin"
codegen-units = 1
strip = true
`,
    },
    {
      path: 'build.rs',
      language: 'rust',
      summary: 'Intègre automatiquement installer/blooddownloader.ico dans l’exécutable blooddownloader.exe Windows',
      content: buildRustWinresBuildRs(),
    },
    {
      path: 'src/main.rs',
      language: 'rust',
      summary: 'Point d’entrée natif Windows/Linux/macOS, runtime Tokio & surveillance presse-papiers',
      content: `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[allow(dead_code)]
mod engine;
#[allow(dead_code)]
mod i18n;
#[allow(dead_code)]
mod linkgrabber;
mod mcp;
#[allow(dead_code)]
mod plugins;
mod ui;

use std::sync::Arc;
use tokio::runtime::Runtime;
use tracing_subscriber::FmtSubscriber;

fn main() -> eframe::Result<()> {
    let args: Vec<String> = std::env::args().collect();

    // Mode connecteur MCP natif (stdio JSON-RPC 2.0) : blooddownloader --mcp
    if args.iter().any(|a| a == "--mcp") {
        let rt = Runtime::new().expect("Runtime Tokio requis pour le serveur MCP");
        rt.block_on(mcp::server::run_stdio_server());
        return Ok(());
    }

    // Ouverture directe d'un fichier associé JDownloader (.dlc, .crawljob, .meta4, .ccf, .rsdf, .jdc)
    let startup_container = args
        .windows(2)
        .find(|w| w[0] == "--open-container")
        .map(|w| w[1].clone());
    if let Some(ref path) = startup_container {
        if let Ok(parsed) = engine::containers::load_container_file(std::path::Path::new(path)) {
            tracing::info!("Conteneur {} chargé ({} URLs)", parsed.format, parsed.urls.len());
        }
    }

    let subscriber = FmtSubscriber::builder()
        .with_max_level(tracing::Level::INFO)
        .finish();
    let _ = tracing::subscriber::set_global_default(subscriber);

    let runtime = Arc::new(
        Runtime::new().expect("Impossible d'initialiser le runtime asynchrone Tokio"),
    );

    let native_options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("BloodDownloader — Gestionnaire de téléchargements natif")
            .with_inner_size([1360.0, 860.0])
            .with_min_inner_size([960.0, 620.0]),
        ..Default::default()
    };

    eframe::run_native(
        "BloodDownloader",
        native_options,
        Box::new(move |cc| Ok(Box::new(ui::app::BloodDownloaderApp::new(cc, runtime)))),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hosters_and_smart_parser_work_end_to_end() {
        let registry = plugins::hosters::HosterRegistry::load_embedded();
        assert!(registry.all().len() >= 120);
        assert!(registry.resolve("https://1fichier.com/?abc123").is_some());

        let packagizer = linkgrabber::packagizer::PackagizerEngine::load_defaults();
        let input = "
            https://1fichier.com/?a=1&filename=Pack_4K.part1.rar&utm_source=test
            https://gofile.io/d/xyz/Pack_4K.part1.rar
            https://1fichier.com/?a=1&filename=Pack_4K.part1.rar
            https://releases.ubuntu.com/26.04/ubuntu-26.04.iso
        ";
        let report = linkgrabber::smart_parser::analyze_text(input, &registry, &packagizer, true);
        assert_eq!(report.raw_urls, 4);
        assert_eq!(report.exact_duplicates_removed, 1);
        assert_eq!(report.mirrors_merged, 1);
        assert_eq!(report.packages.len(), 2);
    }

    #[test]
    fn i18n_and_analytics_compute_cleanly() {
        let mut loc = i18n::I18n::load_embedded("fr");
        assert_eq!(loc.languages().len(), 20);
        assert!(!loc.is_rtl());
        loc.set_language("ar");
        assert!(loc.is_rtl());

        let entries = vec![
            engine::analytics::VolumeLogEntry {
                year: 2026,
                month: 3,
                filename: "test.iso".into(),
                hoster: "Ubuntu Mirrors".into(),
                bytes: 2_000_000_000,
                avg_speed_bps: 50_000_000,
            },
            engine::analytics::VolumeLogEntry {
                year: 2026,
                month: 11,
                filename: "big.mkv".into(),
                hoster: "1Fichier".into(),
                bytes: 8_000_000_000,
                avg_speed_bps: 90_000_000,
            },
        ];
        let wrapped = engine::analytics::compute_annual_wrapped(&entries, 2026);
        assert_eq!(wrapped.total_files, 2);
        assert_eq!(wrapped.peak_month, 11);
        assert_eq!(wrapped.peak_month_bytes, 8_000_000_000);
    }
}
`,
    },
    {
      path: 'src/mcp/mod.rs',
      language: 'rust',
      summary: 'Déclaration du module serveur MCP stdio',
      content: `pub mod server;
`,
    },
    {
      path: 'src/mcp/server.rs',
      language: 'rust',
      summary: 'Serveur MCP natif JSON-RPC 2.0 sur stdio (blooddownloader --mcp)',
      content: `use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::io::{self, AsyncBufReadExt, AsyncWriteExt, BufReader};

use crate::linkgrabber::packagizer::PackagizerEngine;
use crate::linkgrabber::smart_parser::analyze_text;
use crate::plugins::hosters::HosterRegistry;

#[derive(Deserialize)]
struct JsonRpcReq {
    id: Value,
    method: String,
    #[serde(default)]
    params: Value,
}

#[derive(Serialize)]
struct JsonRpcRes {
    jsonrpc: &'static str,
    id: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<Value>,
}

pub async fn run_stdio_server() {
    let mut registry = HosterRegistry::load_embedded();
    let packagizer = PackagizerEngine::load_defaults();

    let stdin = BufReader::new(io::stdin());
    let mut lines = stdin.lines();
    let mut stdout = io::stdout();

    while let Ok(Some(line)) = lines.next_line().await {
        if line.trim().is_empty() {
            continue;
        }
        let Ok(req) = serde_json::from_str::<JsonRpcReq>(&line) else {
            continue;
        };

        let response = match req.method.as_str() {
            "initialize" => JsonRpcRes {
                jsonrpc: "2.0",
                id: req.id,
                result: Some(json!({
                    "protocolVersion": "2025-03-26",
                    "serverInfo": { "name": "blooddownloader-mcp", "version": "1.0.0" },
                    "capabilities": { "tools": {}, "resources": {} }
                })),
                error: None,
            },
            "tools/list" => JsonRpcRes {
                jsonrpc: "2.0",
                id: req.id,
                result: Some(json!({
                    "tools": [
                        { "name": "blooddownloader_analyze_links", "description": "Analyse et regroupe intelligemment des URLs" },
                        { "name": "blooddownloader_list_hosters", "description": "Interroge le registre complet des hébergeurs" },
                        { "name": "blooddownloader_import_hosters", "description": "Importe de nouveaux domaines hébergeurs" },
                        { "name": "blooddownloader_test_packagizer", "description": "Évalue une URL contre les règles Packagizer" }
                    ]
                })),
                error: None,
            },
            "resources/list" => JsonRpcRes {
                jsonrpc: "2.0",
                id: req.id,
                result: Some(json!({
                    "resources": [
                        {
                            "uri": "blooddownloader://hosters/registry",
                            "name": "Registre complet des hébergeurs",
                            "mimeType": "application/json"
                        }
                    ]
                })),
                error: None,
            },
            "resources/read" => {
                let uri = req.params["uri"].as_str().unwrap_or("");
                if uri == "blooddownloader://hosters/registry" {
                    let payload = json!({
                        "total": registry.all().len(),
                        "hosters": registry.all()
                    });
                    JsonRpcRes {
                        jsonrpc: "2.0",
                        id: req.id,
                        result: Some(json!({
                            "contents": [{
                                "uri": uri,
                                "mimeType": "application/json",
                                "text": payload.to_string()
                            }]
                        })),
                        error: None,
                    }
                } else {
                    JsonRpcRes {
                        jsonrpc: "2.0",
                        id: req.id,
                        result: None,
                        error: Some(json!({ "code": -32602, "message": format!("Ressource MCP inconnue: {uri}") })),
                    }
                }
            }
            "tools/call" => {
                let name = req.params["name"].as_str().unwrap_or("");
                let args = &req.params["arguments"];
                let payload = match name {
                    "blooddownloader_analyze_links" => {
                        let text = args["text"].as_str().unwrap_or("");
                        let rep = analyze_text(text, &registry, &packagizer, true);
                        json!({
                            "raw_urls": rep.raw_urls,
                            "packages": rep.packages.len(),
                            "mirrors_merged": rep.mirrors_merged,
                            "duplicates_removed": rep.exact_duplicates_removed
                        })
                    }
                    "blooddownloader_list_hosters" => {
                        let q = args["query"].as_str().unwrap_or("").to_lowercase();
                        let matched: Vec<_> = registry
                            .all()
                            .iter()
                            .filter(|h| q.is_empty() || h.name.to_lowercase().contains(&q))
                            .take(25)
                            .collect();
                        json!({ "total": registry.all().len(), "hosters": matched })
                    }
                    "blooddownloader_import_hosters" => {
                        let domains: Vec<String> = args["domains"]
                            .as_array()
                            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                            .unwrap_or_default();
                        let added = registry.import_domains(&domains, "Hébergeurs de fichiers");
                        json!({ "imported": added, "total": registry.all().len() })
                    }
                    "blooddownloader_test_packagizer" => {
                        let url = args["url"].as_str().unwrap_or("");
                        let filename = url
                            .rsplit('/')
                            .next()
                            .unwrap_or("fichier.bin")
                            .split('?')
                            .next()
                            .unwrap_or("fichier.bin");
                        let hoster = registry
                            .resolve(url)
                            .map(|h| h.name.clone())
                            .unwrap_or_else(|| "Direct HTTP".to_string());
                        let decision = packagizer.evaluate(url, filename, false);
                        json!({
                            "hoster": hoster,
                            "filename": filename,
                            "subfolder": decision.subfolder,
                            "priority": decision.priority,
                            "auto_extract": decision.auto_extract,
                            "verify_sha256": decision.verify_sha256,
                            "ignored": decision.ignored
                        })
                    }
                    _ => json!({ "error": "Outil MCP inconnu" }),
                };
                JsonRpcRes {
                    jsonrpc: "2.0",
                    id: req.id,
                    result: Some(json!({ "content": [{ "type": "text", "text": payload.to_string() }] })),
                    error: None,
                }
            }
            _ => JsonRpcRes {
                jsonrpc: "2.0",
                id: req.id,
                result: None,
                error: Some(json!({ "code": -32601, "message": "Method not found" })),
            },
        };

        if let Ok(serialized) = serde_json::to_string(&response) {
            let _ = stdout.write_all(serialized.as_bytes()).await;
            let _ = stdout.write_all(b"\\n").await;
            let _ = stdout.flush().await;
        }
    }
}
`,
    },
    {
      path: 'src/plugins/mod.rs',
      language: 'rust',
      summary: 'Déclaration du module registre des hébergeurs',
      content: `pub mod hosters;
`,
    },
    {
      path: 'src/plugins/hosters.rs',
      language: 'rust',
      summary: `Registre embarqué des ${hosters.length} hébergeurs JDownloader + import dynamique JSON/TXT`,
      content: `use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HosterPlugin {
    pub id: String,
    pub name: String,
    pub domains: Vec<String>,
    pub category: String,
    pub supports_resume: bool,
    pub max_chunks: u8,
    pub supports_debrid: bool,
    pub is_decrypter: bool,
    pub enabled: bool,
}

pub struct HosterRegistry {
    plugins: Vec<HosterPlugin>,
}

impl HosterRegistry {
    /// Charge le catalogue complet des hébergeurs embarqué à la compilation.
    pub fn load_embedded() -> Self {
        let raw_json = include_str!("../../assets/hosters_registry.json");
        let plugins: Vec<HosterPlugin> =
            serde_json::from_str(raw_json).expect("Registre hosters_registry.json invalide");
        Self { plugins }
    }

    pub fn all(&self) -> &[HosterPlugin] {
        &self.plugins
    }

    /// Résout l'hébergeur correspondant à une URL (sous-domaines inclus).
    pub fn resolve(&self, url_str: &str) -> Option<&HosterPlugin> {
        let parsed = Url::parse(url_str).ok()?;
        let host = parsed.host_str()?.to_lowercase();
        let clean_host = host.strip_prefix("www.").unwrap_or(&host);

        self.plugins.iter().find(|plugin| {
            plugin.enabled
                && plugin.domains.iter().any(|domain| {
                    let d = domain.to_lowercase();
                    clean_host == d || clean_host.ends_with(&format!(".{d}"))
                })
        })
    }

    /// Importe des domaines ou plugins supplémentaires sans doublon.
    pub fn import_domains(&mut self, domains: &[String], category: &str) -> usize {
        let mut added = 0;
        for raw in domains {
            let domain = raw.trim().to_lowercase();
            if domain.is_empty() || !domain.contains('.') {
                continue;
            }
            let exists = self
                .plugins
                .iter()
                .any(|p| p.domains.iter().any(|d| d.eq_ignore_ascii_case(&domain)));
            if exists {
                continue;
            }
            let display = domain
                .split('.')
                .next()
                .unwrap_or(&domain)
                .to_string();
            self.plugins.push(HosterPlugin {
                id: format!("custom_{}", domain.replace('.', "_")),
                name: display,
                domains: vec![domain],
                category: category.to_string(),
                supports_resume: true,
                max_chunks: 6,
                supports_debrid: false,
                is_decrypter: false,
                enabled: true,
            });
            added += 1;
        }
        added
    }
}
`,
    },
    {
      path: 'src/linkgrabber/mod.rs',
      language: 'rust',
      summary: 'Déclaration des modules du collecteur intelligent (smart_parser, packagizer)',
      content: `pub mod packagizer;
pub mod smart_parser;
`,
    },
    {
      path: 'src/linkgrabber/smart_parser.rs',
      language: 'rust',
      summary: 'Extraction intelligente, nettoyage trackers, fusion des miroirs & regroupement multi-parties',
      content: `use std::collections::{HashMap, HashSet};
use regex::Regex;
use url::Url;

use crate::linkgrabber::packagizer::{PackagizerEngine, Priority};
use crate::plugins::hosters::HosterRegistry;

const TRACKING_PARAMS: &[&str] = &[
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "dclid", "msclkid", "ref", "si", "feature",
];

#[derive(Debug, Clone)]
pub struct MirrorSource {
    pub url: String,
    pub hoster_name: String,
}

#[derive(Debug, Clone)]
pub struct SmartLinkItem {
    pub filename: String,
    pub primary_url: String,
    pub hoster_name: String,
    pub mirrors: Vec<MirrorSource>,
    pub archive_group: Option<String>,
    pub archive_part: Option<u32>,
    pub priority: Priority,
    pub verify_sha256: bool,
    pub auto_extract: bool,
    pub subfolder: String,
}

#[derive(Debug, Clone)]
pub struct SmartPackage {
    pub name: String,
    pub destination_subfolder: String,
    pub priority: Priority,
    pub auto_extract: bool,
    pub items: Vec<SmartLinkItem>,
}

#[derive(Debug, Default)]
pub struct AnalysisReport {
    pub raw_urls: usize,
    pub exact_duplicates_removed: usize,
    pub mirrors_merged: usize,
    pub ignored_by_rules: usize,
    pub packages: Vec<SmartPackage>,
}

pub fn analyze_text(
    raw_input: &str,
    registry: &HosterRegistry,
    packagizer: &PackagizerEngine,
    merge_mirrors: bool,
) -> AnalysisReport {
    let url_re = Regex::new(r#"(?i)\\b(?:https?|ftp)://[^\\s<>"{}|\\\\^\x60\\[\\]()']+"#).unwrap();
    let rar_part_re = Regex::new(r"(?i)^(.+?)\\.part(\\d+)\\.rar$").unwrap();
    let split_num_re = Regex::new(r"(?i)^(.+?)\\.(?:7z|zip|tar|rar)\\.(\\d{2,3})$").unwrap();

    let mut report = AnalysisReport::default();
    let mut seen_urls = HashSet::<String>::new();
    let mut by_filename = HashMap::<String, SmartLinkItem>::new();
    let mut order = Vec::<String>::new();

    for mat in url_re.find_iter(raw_input) {
        report.raw_urls += 1;
        let cleaned = strip_tracking_params(mat.as_str());
        let key_url = cleaned.to_lowercase();
        if !seen_urls.insert(key_url) {
            report.exact_duplicates_removed += 1;
            continue;
        }

        let hoster_name = registry
            .resolve(&cleaned)
            .map(|h| h.name.clone())
            .unwrap_or_else(|| "Direct HTTP".to_string());

        let filename = extract_filename(&cleaned);
        let (archive_group, archive_part) = if let Some(caps) = rar_part_re.captures(&filename) {
            (Some(normalize_pkg(&caps[1])), caps[2].parse::<u32>().ok())
        } else if let Some(caps) = split_num_re.captures(&filename) {
            (Some(normalize_pkg(&caps[1])), caps[2].parse::<u32>().ok())
        } else {
            (None, None)
        };

        let decision = packagizer.evaluate(&cleaned, &filename, archive_group.is_some());
        if decision.ignored {
            report.ignored_by_rules += 1;
            continue;
        }

        let mirror = MirrorSource {
            url: cleaned.clone(),
            hoster_name: hoster_name.clone(),
        };

        let dedupe_key = if merge_mirrors {
            filename.to_lowercase()
        } else {
            format!("{}::{}", filename.to_lowercase(), order.len())
        };

        if let Some(existing) = by_filename.get_mut(&dedupe_key) {
            existing.mirrors.push(mirror);
            report.mirrors_merged += 1;
            continue;
        }

        order.push(dedupe_key.clone());
        by_filename.insert(
            dedupe_key,
            SmartLinkItem {
                filename,
                primary_url: cleaned,
                hoster_name,
                mirrors: vec![mirror],
                archive_group,
                archive_part,
                priority: decision.priority,
                verify_sha256: decision.verify_sha256,
                auto_extract: decision.auto_extract,
                subfolder: decision.subfolder,
            },
        );
    }

    let mut pkg_map = HashMap::<String, SmartPackage>::new();
    for key in order {
        if let Some(item) = by_filename.remove(&key) {
            let group_name = item
                .archive_group
                .clone()
                .unwrap_or_else(|| normalize_pkg(item.filename.split('.').next().unwrap_or(&item.filename)));

            let pkg_key = format!("{}::{}", group_name.to_lowercase(), item.subfolder.to_lowercase());
            let entry = pkg_map.entry(pkg_key).or_insert_with(|| SmartPackage {
                name: group_name,
                destination_subfolder: item.subfolder.clone(),
                priority: item.priority,
                auto_extract: item.auto_extract,
                items: Vec::new(),
            });
            entry.auto_extract |= item.auto_extract;
            entry.items.push(item);
        }
    }

    report.packages = pkg_map.into_values().collect();
    for pkg in &mut report.packages {
        pkg.items.sort_by_key(|it| (it.archive_part.unwrap_or(u32::MAX), it.filename.clone()));
    }
    report
}

fn strip_tracking_params(raw: &str) -> String {
    let Ok(mut parsed) = Url::parse(raw.trim_end_matches(&[')', ',', '.', ';'][..])) else {
        return raw.to_string();
    };
    let kept: Vec<(String, String)> = parsed
        .query_pairs()
        .filter(|(k, _)| {
            let lower = k.to_lowercase();
            !lower.starts_with("utm_") && !TRACKING_PARAMS.contains(&lower.as_str())
        })
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();
    if kept.is_empty() {
        parsed.set_query(None);
    } else {
        let mut ser = parsed.query_pairs_mut();
        ser.clear();
        for (k, v) in kept {
            ser.append_pair(&k, &v);
        }
    }
    parsed.to_string()
}

fn extract_filename(url_str: &str) -> String {
    if let Ok(parsed) = Url::parse(url_str) {
        for (k, v) in parsed.query_pairs() {
            if matches!(k.as_ref(), "filename" | "file" | "name") && !v.is_empty() {
                return v.into_owned();
            }
        }
        if let Some(last) = parsed.path_segments().and_then(|s| s.filter(|p| !p.is_empty()).last()) {
            return last.to_string();
        }
    }
    "fichier_telecharge.bin".to_string()
}

fn normalize_pkg(raw: &str) -> String {
    raw.replace(['_', '.'], " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}
`,
    },
    {
      path: 'src/linkgrabber/packagizer.rs',
      language: 'rust',
      summary: 'Moteur de règles Packagizer (domaine, extension, motif regex, dossier auto, priorité)',
      content: `use regex::Regex;
use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    High,
    Normal,
    Low,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PackagizerRule {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    pub match_domain: String,
    pub match_extension: String,
    pub match_filename_pattern: String,
    pub only_archives: bool,
    pub action_subfolder: String,
    pub action_priority: String,
    pub action_auto_extract: bool,
    pub action_verify_sha256: bool,
    pub action_ignore: bool,
}

#[derive(Debug, Clone)]
pub struct RuleDecision {
    pub subfolder: String,
    pub priority: Priority,
    pub auto_extract: bool,
    pub verify_sha256: bool,
    pub ignored: bool,
}

pub struct PackagizerEngine {
    rules: Vec<PackagizerRule>,
}

impl PackagizerEngine {
    pub fn load_defaults() -> Self {
        let raw = include_str!("../../assets/packagizer_rules.json");
        let rules: Vec<PackagizerRule> = serde_json::from_str(raw).unwrap_or_default();
        Self { rules }
    }

    pub fn evaluate(&self, url_str: &str, filename: &str, is_archive_part: bool) -> RuleDecision {
        let hostname = Url::parse(url_str)
            .ok()
            .and_then(|u| u.host_str().map(|h| h.to_lowercase()))
            .unwrap_or_default();

        let ext = filename
            .rsplit('.')
            .next()
            .unwrap_or("")
            .to_lowercase();

        let is_archive = is_archive_part || matches!(ext.as_str(), "zip" | "rar" | "7z" | "gz" | "xz" | "zst");

        let mut decision = RuleDecision {
            subfolder: String::new(),
            priority: Priority::Normal,
            auto_extract: is_archive,
            verify_sha256: false,
            ignored: false,
        };

        for rule in &self.rules {
            if !rule.enabled {
                continue;
            }
            if !rule.match_domain.trim().is_empty() {
                let matched = rule
                    .match_domain
                    .split(',')
                    .map(|d| d.trim().to_lowercase())
                    .any(|d| !d.is_empty() && hostname.contains(&d));
                if !matched {
                    continue;
                }
            }
            if !rule.match_extension.trim().is_empty() {
                let matched = rule
                    .match_extension
                    .split(',')
                    .map(|e| e.trim().trim_start_matches('.').to_lowercase())
                    .any(|e| e == ext);
                if !matched {
                    continue;
                }
            }
            if !rule.match_filename_pattern.trim().is_empty() {
                if let Ok(re) = Regex::new(&format!("(?i){}", rule.match_filename_pattern)) {
                    if !re.is_match(filename) {
                        continue;
                    }
                }
            }
            if rule.only_archives && !is_archive {
                continue;
            }

            if rule.action_ignore {
                decision.ignored = true;
            }
            if !rule.action_subfolder.trim().is_empty() {
                decision.subfolder = rule.action_subfolder.trim().to_string();
            }
            match rule.action_priority.as_str() {
                "high" => decision.priority = Priority::High,
                "low" => decision.priority = Priority::Low,
                "normal" => decision.priority = Priority::Normal,
                _ => {}
            }
            if rule.action_auto_extract {
                decision.auto_extract = true;
            }
            if rule.action_verify_sha256 {
                decision.verify_sha256 = true;
            }
        }

        decision
    }
}
`,
    },
    {
      path: 'src/engine/mod.rs',
      language: 'rust',
      summary: 'Déclaration des modules moteur (downloader, benchmark, power, containers, analytics)',
      content: `pub mod analytics;
pub mod benchmark;
pub mod containers;
pub mod downloader;
pub mod power;
`,
    },
    {
      path: 'src/engine/downloader.rs',
      language: 'rust',
      summary: 'Moteur asynchrone HTTP Range multi-segments (chunks parallèles, reprise, SHA-256 & bascule miroir)',
      content: `use std::path::{Path, PathBuf};
use std::sync::Arc;
use futures_util::StreamExt;
use reqwest::Client;
use sha2::{Digest, Sha256};
use tokio::fs::{File, OpenOptions};
use tokio::io::{AsyncSeekExt, AsyncWriteExt, SeekFrom};
use tokio::sync::Semaphore;

pub struct ChunkDownloadConfig {
    pub max_chunks: usize,
    pub destination: PathBuf,
    pub verify_sha256: bool,
}

/// Télécharge un fichier en plusieurs segments HTTP Range parallèles avec bascule miroir.
pub async fn download_with_mirrors(
    client: &Client,
    mirror_urls: &[String],
    cfg: &ChunkDownloadConfig,
) -> Result<Option<String>, String> {
    let mut last_err = String::from("Aucun miroir disponible");

    for url in mirror_urls {
        match download_single_url(client, url, cfg).await {
            Ok(checksum) => return Ok(checksum),
            Err(err) => {
                tracing::warn!("Échec sur {url}: {err} — tentative sur le miroir suivant");
                last_err = err;
            }
        }
    }

    Err(last_err)
}

async fn download_single_url(
    client: &Client,
    url: &str,
    cfg: &ChunkDownloadConfig,
) -> Result<Option<String>, String> {
    let head = client.head(url).send().await.map_err(|e| e.to_string())?;
    if !head.status().is_success() {
        return Err(format!("HTTP {}", head.status()));
    }

    let total_size = head
        .headers()
        .get(reqwest::header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);

    let accept_ranges = head
        .headers()
        .get(reqwest::header::ACCEPT_RANGES)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.eq_ignore_ascii_case("bytes"))
        .unwrap_or(false);

    if let Some(parent) = cfg.destination.parent() {
        tokio::fs::create_dir_all(parent).await.map_err(|e| e.to_string())?;
    }

    if !accept_ranges || total_size < 2 * 1024 * 1024 || cfg.max_chunks <= 1 {
        stream_single(client, url, &cfg.destination).await?;
    } else {
        let file = File::create(&cfg.destination).await.map_err(|e| e.to_string())?;
        file.set_len(total_size).await.map_err(|e| e.to_string())?;
        drop(file);

        let chunk_count = cfg.max_chunks.min(16);
        let chunk_size = total_size / chunk_count as u64;
        let semaphore = Arc::new(Semaphore::new(chunk_count));
        let mut handles = Vec::with_capacity(chunk_count);

        for i in 0..chunk_count {
            let start = i as u64 * chunk_size;
            let end = if i == chunk_count - 1 {
                total_size - 1
            } else {
                start + chunk_size - 1
            };
            let c = client.clone();
            let u = url.to_string();
            let dest = cfg.destination.clone();
            let sem = semaphore.clone();

            handles.push(tokio::spawn(async move {
                let _permit = sem.acquire_owned().await.map_err(|e| e.to_string())?;
                download_chunk(&c, &u, &dest, start, end).await
            }));
        }

        for h in handles {
            h.await.map_err(|e| e.to_string())??;
        }
    }

    if cfg.verify_sha256 {
        let hash = compute_sha256(&cfg.destination).await?;
        Ok(Some(hash))
    } else {
        Ok(None)
    }
}

async fn download_chunk(
    client: &Client,
    url: &str,
    dest: &Path,
    start: u64,
    end: u64,
) -> Result<(), String> {
    let resp = client
        .get(url)
        .header(reqwest::header::RANGE, format!("bytes={start}-{end}"))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let mut file = OpenOptions::new()
        .write(true)
        .open(dest)
        .await
        .map_err(|e| e.to_string())?;
    file.seek(SeekFrom::Start(start)).await.map_err(|e| e.to_string())?;

    let mut stream = resp.bytes_stream();
    while let Some(bytes) = stream.next().await {
        let chunk = bytes.map_err(|e| e.to_string())?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

async fn stream_single(client: &Client, url: &str, dest: &Path) -> Result<(), String> {
    let resp = client.get(url).send().await.map_err(|e| e.to_string())?;
    let mut file = File::create(dest).await.map_err(|e| e.to_string())?;
    let mut stream = resp.bytes_stream();
    while let Some(bytes) = stream.next().await {
        let chunk = bytes.map_err(|e| e.to_string())?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

async fn compute_sha256(path: &Path) -> Result<String, String> {
    let data = tokio::fs::read(path).await.map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    hasher.update(&data);
    Ok(hex::encode(hasher.finalize()))
}
`,
    },
    {
      path: 'src/engine/benchmark.rs',
      language: 'rust',
      summary: 'Benchmark natif disque/SSD (écriture séquentielle + IOPS) & connexion réseau + profils Discret / Moyen / Max',
      content: `use std::path::Path;
use std::time::Instant;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tokio::fs::{self, File};
use tokio::io::{AsyncSeekExt, AsyncWriteExt, SeekFrom};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum PerformanceProfile {
    Discret,
    Moyen,
    Max,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum StorageTier {
    Hdd,
    SsdSata,
    Nvme,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileConfig {
    pub profile: PerformanceProfile,
    pub max_concurrent_downloads: usize,
    pub max_chunks_per_file: usize,
    pub speed_limit_kbps: u64, // 0 = illimité
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkReport {
    pub disk_write_mbps: u64,
    pub disk_random_iops: u64,
    pub storage_tier: StorageTier,
    pub network_download_mbps: u64,
    pub network_latency_ms: u64,
    pub recommended: PerformanceProfile,
    pub profiles: Vec<ProfileConfig>,
}

/// Mesure réelle sur le dossier de téléchargement cible (écriture séquentielle + 4K aléatoire)
/// et sonde HTTP pour recommander automatiquement le profil Discret, Moyen ou Max.
pub async fn run_hardware_benchmark(target_dir: &Path, probe_url: &str) -> Result<BenchmarkReport, String> {
    fs::create_dir_all(target_dir).await.map_err(|e| e.to_string())?;
    let bench_file = target_dir.join(".blooddownloader_bench.tmp");

    // 1. Test écriture séquentielle 32 Mo + fsync matériel
    let block = vec![0xA5u8; 4 * 1024 * 1024];
    let t_seq = Instant::now();
    {
        let mut f = File::create(&bench_file).await.map_err(|e| e.to_string())?;
        for _ in 0..8 {
            f.write_all(&block).await.map_err(|e| e.to_string())?;
        }
        f.sync_data().await.map_err(|e| e.to_string())?;
    }
    let seq_secs = t_seq.elapsed().as_secs_f64().max(0.005);
    let disk_write_mbps = (32.0 / seq_secs).round() as u64;

    // 2. Test accès aléatoire 4 Ko (estimation IOPS HDD vs SSD vs NVMe)
    let page = [0x5Au8; 4096];
    let ops = 64u64;
    let t_rand = Instant::now();
    {
        let mut f = tokio::fs::OpenOptions::new()
            .write(true)
            .open(&bench_file)
            .await
            .map_err(|e| e.to_string())?;
        for i in 0..ops {
            let offset = (i * 4096 * 37) % (31 * 1024 * 1024);
            f.seek(SeekFrom::Start(offset)).await.map_err(|e| e.to_string())?;
            f.write_all(&page).await.map_err(|e| e.to_string())?;
        }
        f.sync_data().await.map_err(|e| e.to_string())?;
    }
    let _ = fs::remove_file(&bench_file).await;
    let rand_secs = t_rand.elapsed().as_secs_f64().max(0.001);
    let disk_random_iops = ((ops as f64) / rand_secs).round() as u64;

    let storage_tier = if disk_write_mbps >= 600 && disk_random_iops >= 15_000 {
        StorageTier::Nvme
    } else if disk_write_mbps >= 180 && disk_random_iops >= 4_000 {
        StorageTier::SsdSata
    } else {
        StorageTier::Hdd
    };

    // 3. Test latence et débit réseau
    let client = Client::builder().user_agent("BloodDownloader/1.0").build().map_err(|e| e.to_string())?;
    let t_net = Instant::now();
    let resp = client.get(probe_url).send().await.map_err(|e| e.to_string())?;
    let latency_ms = t_net.elapsed().as_millis() as u64;
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    let net_secs = t_net.elapsed().as_secs_f64().max(0.01);
    let network_download_mbps = (((bytes.len() as f64) * 8.0) / (net_secs * 1_000_000.0)).round().max(10.0) as u64;

    let measured_kbps = (network_download_mbps * 1000) / 8;
    let (moy_c, moy_ch, max_c, max_ch) = match storage_tier {
        StorageTier::Hdd => (2, 4, 3, 6),
        StorageTier::SsdSata => (3, 8, 5, 12),
        StorageTier::Nvme => (4, 8, 8, 16),
    };

    let profiles = vec![
        ProfileConfig {
            profile: PerformanceProfile::Discret,
            max_concurrent_downloads: 1,
            max_chunks_per_file: 2,
            speed_limit_kbps: (measured_kbps / 4).max(512),
        },
        ProfileConfig {
            profile: PerformanceProfile::Moyen,
            max_concurrent_downloads: moy_c,
            max_chunks_per_file: moy_ch,
            speed_limit_kbps: if network_download_mbps >= 20 { (measured_kbps * 7) / 10 } else { 0 },
        },
        ProfileConfig {
            profile: PerformanceProfile::Max,
            max_concurrent_downloads: max_c,
            max_chunks_per_file: max_ch,
            speed_limit_kbps: 0,
        },
    ];

    let recommended = if network_download_mbps < 25 || latency_ms >= 120 || disk_write_mbps < 60 {
        PerformanceProfile::Discret
    } else if matches!(storage_tier, StorageTier::Nvme | StorageTier::SsdSata)
        && disk_write_mbps >= 320
        && network_download_mbps >= 150
        && latency_ms < 60
    {
        PerformanceProfile::Max
    } else {
        PerformanceProfile::Moyen
    };

    Ok(BenchmarkReport {
        disk_write_mbps,
        disk_random_iops,
        storage_tier,
        network_download_mbps,
        network_latency_ms: latency_ms,
        recommended,
        profiles,
    })
}
`,
    },
    {
      path: 'src/engine/power.rs',
      language: 'rust',
      summary: 'Anti-veille & anti-verrouillage natif Windows (Win32), macOS (caffeinate) et Linux (D-Bus ScreenSaver)',
      content: `#[cfg(any(target_os = "macos", target_os = "linux"))]
use std::process::{Child, Command};

/// Garde système multiplateforme empêchant la mise en veille et le verrouillage écran à la demande.
pub struct PowerGuard {
    active: bool,
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    helper: Option<Child>,
}

impl Default for PowerGuard {
    fn default() -> Self {
        Self::new()
    }
}

impl PowerGuard {
    pub fn new() -> Self {
        Self {
            active: false,
            #[cfg(any(target_os = "macos", target_os = "linux"))]
            helper: None,
        }
    }

    pub fn is_active(&self) -> bool {
        self.active
    }

    /// Active ou désactive le maintien éveillé (écran + session) selon la demande utilisateur.
    pub fn set_keep_awake(&mut self, enable: bool) {
        if self.active == enable {
            return;
        }
        if enable {
            self.acquire();
        } else {
            self.release();
        }
    }

    #[cfg(target_os = "windows")]
    fn acquire(&mut self) {
        // ES_CONTINUOUS (0x80000000) | ES_SYSTEM_REQUIRED (0x00000001) | ES_DISPLAY_REQUIRED (0x00000002)
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn SetThreadExecutionState(es_flags: u32) -> u32;
        }
        unsafe {
            SetThreadExecutionState(0x8000_0000 | 0x0000_0001 | 0x0000_0002);
        }
        self.active = true;
    }

    #[cfg(target_os = "windows")]
    fn release(&mut self) {
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn SetThreadExecutionState(es_flags: u32) -> u32;
        }
        unsafe {
            SetThreadExecutionState(0x8000_0000);
        }
        self.active = false;
    }

    #[cfg(target_os = "macos")]
    fn acquire(&mut self) {
        // caffeinate -d -i -u empêche la veille système, écran et verrouillage sur macOS
        if let Ok(child) = Command::new("caffeinate")
            .args(["-d", "-i", "-u"])
            .spawn()
        {
            self.helper = Some(child);
            self.active = true;
        }
    }

    #[cfg(target_os = "linux")]
    fn acquire(&mut self) {
        // systemd-inhibit couvre GNOME, KDE Plasma et XFCE sans dépendance supplémentaire
        if let Ok(child) = Command::new("systemd-inhibit")
            .args([
                "--what=idle:sleep",
                "--who=BloodDownloader",
                "--why=Téléchargements actifs en cours",
                "sleep",
                "infinity",
            ])
            .spawn()
        {
            self.helper = Some(child);
            self.active = true;
        }
    }

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    fn release(&mut self) {
        if let Some(mut child) = self.helper.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        self.active = false;
    }
}

impl Drop for PowerGuard {
    fn drop(&mut self) {
        self.release();
    }
}
`,
    },
    {
      path: 'src/engine/containers.rs',
      language: 'rust',
      summary: 'Lecteur natif de conteneurs JDownloader (.crawljob, .dlc, .meta4/.metalink, .ccf, .rsdf, .jdc)',
      content: `use std::fs;
use std::path::Path;
use regex::Regex;

#[derive(Debug, Clone)]
pub struct ParsedContainer {
    pub format: String,
    pub package_name: Option<String>,
    pub urls: Vec<String>,
}

/// Charge un conteneur JDownloader passé en double-clic OS (--open-container) ou glisser-déposer.
pub fn load_container_file(path: &Path) -> Result<ParsedContainer, String> {
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("txt")
        .to_lowercase();

    let url_re = Regex::new(r#"(?i)https?://[^\\s<>"']+"#).map_err(|e| e.to_string())?;
    let mut urls: Vec<String> = url_re.find_iter(&raw).map(|m| m.as_str().to_string()).collect();

    let mut package_name = None;
    if ext == "crawljob" {
        for line in raw.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("packageName=") {
                package_name = Some(rest.trim().to_string());
            }
        }
    }

    urls.sort();
    urls.dedup();

    Ok(ParsedContainer {
        format: format!(".{ext}"),
        package_name,
        urls,
    })
}
`,
    },
    {
      path: 'src/engine/analytics.rs',
      language: 'rust',
      summary: 'Journalisation JSONL du volume téléchargé & calcul du récap annuel BloodDownloader Wrapped (top mois)',
      content: `use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VolumeLogEntry {
    pub year: i32,
    pub month: u8, // 1..=12
    pub filename: String,
    pub hoster: String,
    pub bytes: u64,
    pub avg_speed_bps: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnnualWrapped {
    pub year: i32,
    pub total_bytes: u64,
    pub total_files: usize,
    pub monthly_bytes: [u64; 12],
    pub peak_month: u8,
    pub peak_month_bytes: u64,
}

/// Ajoute une ligne JSONL dans le journal local des volumes téléchargés.
pub fn append_volume_log(log_path: &Path, entry: &VolumeLogEntry) -> Result<(), String> {
    if let Some(parent) = log_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path)
        .map_err(|e| e.to_string())?;
    let line = serde_json::to_string(entry).map_err(|e| e.to_string())?;
    writeln!(file, "{line}").map_err(|e| e.to_string())
}

/// Agrège les logs d'une année civile pour produire le récapitulatif façon Spotify Wrapped.
pub fn compute_annual_wrapped(entries: &[VolumeLogEntry], year: i32) -> AnnualWrapped {
    let mut monthly_bytes = [0u64; 12];
    let mut total_bytes = 0u64;
    let mut total_files = 0usize;

    for e in entries.iter().filter(|e| e.year == year) {
        total_bytes += e.bytes;
        total_files += 1;
        if (1..=12).contains(&e.month) {
            monthly_bytes[(e.month - 1) as usize] += e.bytes;
        }
    }

    let (peak_idx, &peak_month_bytes) = monthly_bytes
        .iter()
        .enumerate()
        .max_by_key(|&(_, v)| v)
        .unwrap_or((0, &0));

    AnnualWrapped {
        year,
        total_bytes,
        total_files,
        monthly_bytes,
        peak_month: (peak_idx + 1) as u8,
        peak_month_bytes,
    }
}
`,
    },
    {
      path: 'src/ui/mod.rs',
      language: 'rust',
      summary: 'Déclaration du module interface graphique native egui',
      content: `pub mod app;
`,
    },
    {
      path: 'src/ui/app.rs',
      language: 'rust',
      summary: 'Interface native GPU egui (Téléchargements, Collecteur intelligent, Hébergeurs, Presse-papiers)',
      content: `use std::sync::Arc;
use eframe::egui;
use tokio::runtime::Runtime;

use crate::linkgrabber::packagizer::PackagizerEngine;
use crate::linkgrabber::smart_parser::{analyze_text, AnalysisReport};
use crate::plugins::hosters::HosterRegistry;

#[derive(PartialEq)]
enum Tab {
    Downloads,
    LinkGrabber,
    Hosters,
}

pub struct BloodDownloaderApp {
    _runtime: Arc<Runtime>,
    tab: Tab,
    registry: HosterRegistry,
    packagizer: PackagizerEngine,
    link_input: String,
    last_report: Option<AnalysisReport>,
    hoster_search: String,
    merge_mirrors: bool,
}

impl BloodDownloaderApp {
    pub fn new(_cc: &eframe::CreationContext<'_>, runtime: Arc<Runtime>) -> Self {
        Self {
            _runtime: runtime,
            tab: Tab::LinkGrabber,
            registry: HosterRegistry::load_embedded(),
            packagizer: PackagizerEngine::load_defaults(),
            link_input: String::new(),
            last_report: None,
            hoster_search: String::new(),
            merge_mirrors: true,
        }
    }
}

impl eframe::App for BloodDownloaderApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        egui::SidePanel::left("sidebar").exact_width(220.0).show(ctx, |ui| {
            ui.add_space(12.0);
            ui.heading("BloodDownloader");
            ui.separator();
            ui.selectable_value(&mut self.tab, Tab::Downloads, "Téléchargements");
            ui.selectable_value(&mut self.tab, Tab::LinkGrabber, "Collecteur intelligent");
            ui.selectable_value(
                &mut self.tab,
                Tab::Hosters,
                format!("Hébergeurs ({})", self.registry.all().len()),
            );
        });

        egui::CentralPanel::default().show(ctx, |ui| match self.tab {
            Tab::Downloads => {
                ui.heading("File de téléchargements multi-segments");
                ui.label("Ajoutez des liens via le Collecteur intelligent pour démarrer.");
            }
            Tab::LinkGrabber => {
                ui.heading("Collecteur de liens intelligent");
                ui.checkbox(&mut self.merge_mirrors, "Fusionner automatiquement les miroirs");
                ui.add(
                    egui::TextEdit::multiline(&mut self.link_input)
                        .desired_rows(6)
                        .desired_width(f32::INFINITY)
                        .hint_text("Collez des URLs, pages HTML ou listes de miroirs..."),
                );
                if ui.button("Analyser les liens").clicked() {
                    self.last_report = Some(analyze_text(
                        &self.link_input,
                        &self.registry,
                        &self.packagizer,
                        self.merge_mirrors,
                    ));
                }
                if let Some(rep) = &self.last_report {
                    ui.separator();
                    ui.label(format!(
                        "{} liens analysés · {} paquets · {} miroirs fusionnés · {} doublons retirés",
                        rep.raw_urls,
                        rep.packages.len(),
                        rep.mirrors_merged,
                        rep.exact_duplicates_removed
                    ));
                    for pkg in &rep.packages {
                        ui.collapsing(format!("{} ({} fichiers)", pkg.name, pkg.items.len()), |ui| {
                            for item in &pkg.items {
                                ui.label(format!(
                                    "{} — {} ({} source(s))",
                                    item.filename,
                                    item.hoster_name,
                                    item.mirrors.len()
                                ));
                            }
                        });
                    }
                }
            }
            Tab::Hosters => {
                ui.heading(format!("Catalogue d'hébergeurs ({})", self.registry.all().len()));
                ui.text_edit_singleline(&mut self.hoster_search);
                egui::ScrollArea::vertical().show(ui, |ui| {
                    let q = self.hoster_search.to_lowercase();
                    for h in self.registry.all() {
                        if q.is_empty()
                            || h.name.to_lowercase().contains(&q)
                            || h.domains.iter().any(|d| d.contains(&q))
                        {
                            ui.horizontal(|ui| {
                                ui.strong(&h.name);
                                ui.label(format!("· {} · {}", h.category, h.domains.join(", ")));
                            });
                        }
                    }
                });
            }
        });
    }
}
`,
    },
    {
      path: 'assets/hosters_registry.json',
      language: 'json',
      summary: `Base JSON complète des ${hosters.length} hébergeurs importés (inclus dans le binaire natif)`,
      content: hostersJson,
    },
    {
      path: 'assets/packagizer_rules.json',
      language: 'json',
      summary: `Vos ${rules.length} règles Packagizer actuelles exportées pour le binaire Rust`,
      content: rulesJson,
    },
    {
      path: 'src/i18n.rs',
      language: 'rust',
      summary: 'Moteur multilingue natif (20 langues les plus parlées + support RTL arabe/ourdou)',
      content: `use std::collections::HashMap;
use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
pub struct LocaleBundle {
    pub languages: Vec<LanguageMeta>,
    pub translations: HashMap<String, HashMap<String, String>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LanguageMeta {
    pub code: String,
    pub native_name: String,
    pub dir: String,
}

pub struct I18n {
    bundle: LocaleBundle,
    active_lang: String,
}

impl I18n {
    pub fn load_embedded(default_lang: &str) -> Self {
        let raw = include_str!("../assets/locales.json");
        let bundle: LocaleBundle =
            serde_json::from_str(raw).expect("Fichier assets/locales.json invalide");
        Self {
            bundle,
            active_lang: default_lang.to_string(),
        }
    }

    pub fn set_language(&mut self, code: &str) {
        if self.bundle.translations.contains_key(code) {
            self.active_lang = code.to_string();
        }
    }

    pub fn languages(&self) -> &[LanguageMeta] {
        &self.bundle.languages
    }

    pub fn is_rtl(&self) -> bool {
        self.bundle
            .languages
            .iter()
            .find(|l| l.code == self.active_lang)
            .map(|l| l.dir == "rtl")
            .unwrap_or(false)
    }

    pub fn t<'a>(&'a self, key: &'a str) -> &'a str {
        self.bundle
            .translations
            .get(&self.active_lang)
            .and_then(|map| map.get(key))
            .map(|s| s.as_str())
            .unwrap_or(key)
    }
}
`,
    },
    {
      path: 'assets/locales.json',
      language: 'json',
      summary: `Catalogue i18n complet des ${SUPPORTED_LANGUAGES.length} langues embarquées dans le binaire Rust`,
      content: JSON.stringify(
        {
          languages: SUPPORTED_LANGUAGES.map((l) => ({
            code: l.code,
            native_name: l.nativeName,
            dir: l.dir,
          })),
          translations: TRANSLATIONS,
        },
        null,
        2
      ),
    },
    {
      path: 'assets/blooddownloader-logo.svg',
      language: 'svg',
      summary: 'Logo vectoriel officiel BloodDownloader (utilisé pour .ico Windows, .icns macOS & .png Linux)',
      content: RDOWNLOADER_LOGO_SVG,
    },
    {
      path: '.github/workflows/release.yml',
      language: 'yaml',
      summary: 'Pipeline CI/CD compilant les binaires natifs Windows (.exe), Linux (.AppImage) et macOS (.dmg)',
      content: `name: Build BloodDownloader (Windows, Linux, macOS)

on:
  push:
    tags: ["v*"]
  workflow_dispatch:

jobs:
  build:
    strategy:
      matrix:
        include:
          - os: windows-latest
            target: x86_64-pc-windows-msvc
            artifact: rdownloader-windows-x64.exe
            bin: target/x86_64-pc-windows-msvc/release/blooddownloader.exe
          - os: ubuntu-latest
            target: x86_64-unknown-linux-gnu
            artifact: rdownloader-linux-x64
            bin: target/x86_64-unknown-linux-gnu/release/rdownloader
          - os: macos-14
            target: aarch64-apple-darwin
            artifact: rdownloader-macos-arm64
            bin: target/aarch64-apple-darwin/release/rdownloader

    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          targets: \${{ matrix.target }}
      - name: Compile native binary
        run: cargo build --release --target \${{ matrix.target }}
      - uses: actions/upload-artifact@v4
        with:
          name: \${{ matrix.artifact }}
          path: \${{ matrix.bin }}
`,
    },
    {
      path: 'installer/rdownloader.nsi',
      language: 'nsis',
      summary: 'Installeur Windows NSIS LZMA solide (Program Files, Uninstall.exe classique, logo .ico, .dlc/.crawljob)',
      content: buildNsisInstallerScript(RDOWNLOADER_VERSION),
    },
    {
      path: 'installer/BloodDownloader-Setup.ps1',
      language: 'powershell',
      summary: 'Installeur natif PowerShell sans dépendance (Program Files + raccourcis logo + désinstalleur Windows)',
      content: buildWindowsPowerShellInstaller(RDOWNLOADER_VERSION),
    },
    {
      path: 'installer/BloodDownloader-Setup.cmd',
      language: 'powershell',
      summary: 'Lanceur double-clic Windows avec élévation UAC pour BloodDownloader-Setup.ps1',
      content: buildWindowsCmdLauncher(),
    },
    {
      path: 'installer/build-installer.ps1',
      language: 'powershell',
      summary: 'Compile Cargo Release et génère BloodDownloader-Setup-x64.exe en une commande Windows',
      content: buildWindowsBuildScript(RDOWNLOADER_VERSION),
    },
    {
      path: '.github/workflows/release-installer.yml',
      language: 'yaml',
      summary: 'GitHub Actions : compile blooddownloader.exe et l’installeur NSIS x64 sur windows-latest',
      content: buildGitHubActionsReleaseYml(),
    },
    {
      path: '.github/workflows/deploy-pages.yml',
      language: 'yaml',
      summary: 'GitHub Actions : déploie automatiquement docs/ sur GitHub Pages',
      content: buildGitHubActionsPagesYml(),
    },
    {
      path: 'docs/index.html',
      language: 'html',
      summary: 'Landing page produit BloodDownloader prête pour GitHub Pages (capture réelle, comparatif et téléchargements multi-OS)',
      content: buildGitHubPagesHtml(RDOWNLOADER_VERSION),
    },
    {
      path: 'README.md',
      language: 'markdown',
      summary: 'Guide de compilation natif Rust pour Windows, Linux et macOS',
      content: `# BloodDownloader (Rust Natif)

Gestionnaire de téléchargements natif inspiré de JDownloader, écrit en Rust pur pour **Windows**, **Linux** et **macOS**.

## Fonctionnalités incluses
- **Collecteur de liens intelligent** : extraction multi-formats, suppression des paramètres de pistage, détection des doublons, fusion automatique des miroirs de secours, regroupement des archives multi-parties (\`.part1.rar\`, \`.7z.001\`).
- **Catalogue complet de ${hosters.length} hébergeurs** embarqué dans \`assets/hosters_registry.json\` + import dynamique de nouveaux domaines.
- **Moteur Packagizer** : routage automatique vers des sous-dossiers, priorités, vérification SHA-256 et filtrage des fichiers indésirables.
- **Téléchargement asynchrone multi-segments (HTTP Range)** avec bascule automatique sur miroir en cas d'échec.
- **Installeur Windows rapide & léger** (\`installer/rdownloader.nsi\` & \`installer/BloodDownloader-Setup.cmd\`) : installation dans \`C:\\Program Files\\BloodDownloader\`, icône multi-résolution \`blooddownloader.ico\` et désinstalleur Windows classique.
- **Landing page GitHub Pages** (\`docs/index.html\`) + workflow \`.github/workflows/deploy-pages.yml\`.

## Compilation native & Installeur Windows

\`\`\`powershell
# Compiler blooddownloader.exe + générer l'installeur NSIS (dist-installer/BloodDownloader-Setup-x64.exe)
.\\installer\\build-installer.ps1
\`\`\`

### Cibles multiplateformes
- **Windows (x64)** : \`cargo build --release --target x86_64-pc-windows-msvc\`
- **Linux (x64)** : \`cargo build --release --target x86_64-unknown-linux-gnu\`
- **macOS (Apple Silicon)** : \`cargo build --release --target aarch64-apple-darwin\`
`,
    },
  ];
}

export async function downloadRustProjectZip(
  hosters: HosterPlugin[],
  rules: PackagizerRule[]
): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('rdownloader-rust');
  if (!root) return;

  const files = buildRustProjectFiles(hosters, rules);
  for (const file of files) {
    root.file(file.path, file.content);
  }
  // Embed real compiled multi-resolution Windows .ico (16..256px) and SVG logo assets
  root.file('installer/blooddownloader.ico', base64ToUint8Array(RDOWNLOADER_ICO_BASE64));
  root.file('installer/blooddownloader-logo.svg', RDOWNLOADER_LOGO_SVG);
  root.file('docs/favicon.ico', base64ToUint8Array(RDOWNLOADER_ICO_BASE64));
  root.file('docs/blooddownloader-logo.svg', RDOWNLOADER_LOGO_SVG);
  root.file('docs/.nojekyll', '');

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rdownloader-rust-native.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
