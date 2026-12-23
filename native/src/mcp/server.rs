use serde::{Deserialize, Serialize};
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
                    "serverInfo": { "name": "rdownloader-mcp", "version": "1.0.0" },
                    "capabilities": { "tools": {}, "resources": {} }
                })),
                error: None,
            },
            "tools/list" => JsonRpcRes {
                jsonrpc: "2.0",
                id: req.id,
                result: Some(json!({
                    "tools": [
                        { "name": "rdownloader_analyze_links", "description": "Analyse et regroupe intelligemment des URLs" },
                        { "name": "rdownloader_list_hosters", "description": "Interroge le registre complet des hébergeurs" },
                        { "name": "rdownloader_import_hosters", "description": "Importe de nouveaux domaines hébergeurs" },
                        { "name": "rdownloader_test_packagizer", "description": "Évalue une URL contre les règles Packagizer" }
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
                            "uri": "rdownloader://hosters/registry",
                            "name": "Registre complet des hébergeurs",
                            "mimeType": "application/json"
                        }
                    ]
                })),
                error: None,
            },
            "resources/read" => {
                let uri = req.params["uri"].as_str().unwrap_or("");
                if uri == "rdownloader://hosters/registry" {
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
                    "rdownloader_analyze_links" => {
                        let text = args["text"].as_str().unwrap_or("");
                        let rep = analyze_text(text, &registry, &packagizer, true);
                        json!({
                            "raw_urls": rep.raw_urls,
                            "packages": rep.packages.len(),
                            "mirrors_merged": rep.mirrors_merged,
                            "duplicates_removed": rep.exact_duplicates_removed
                        })
                    }
                    "rdownloader_list_hosters" => {
                        let q = args["query"].as_str().unwrap_or("").to_lowercase();
                        let matched: Vec<_> = registry
                            .all()
                            .iter()
                            .filter(|h| q.is_empty() || h.name.to_lowercase().contains(&q))
                            .take(25)
                            .collect();
                        json!({ "total": registry.all().len(), "hosters": matched })
                    }
                    "rdownloader_import_hosters" => {
                        let domains: Vec<String> = args["domains"]
                            .as_array()
                            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                            .unwrap_or_default();
                        let added = registry.import_domains(&domains, "Hébergeurs de fichiers");
                        json!({ "imported": added, "total": registry.all().len() })
                    }
                    "rdownloader_test_packagizer" => {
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
            let _ = stdout.write_all(b"\n").await;
            let _ = stdout.flush().await;
        }
    }
}
