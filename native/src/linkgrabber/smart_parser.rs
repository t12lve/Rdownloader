use std::collections::{HashMap, HashSet};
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
    let url_re = Regex::new(r#"(?i)\b(?:https?|ftp)://[^\s<>"{}|\\^`\[\]()']+"#).unwrap();
    let rar_part_re = Regex::new(r"(?i)^(.+?)\.part(\d+)\.rar$").unwrap();
    let split_num_re = Regex::new(r"(?i)^(.+?)\.(?:7z|zip|tar|rar)\.(\d{2,3})$").unwrap();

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
