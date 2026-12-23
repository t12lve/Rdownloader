use regex::Regex;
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
