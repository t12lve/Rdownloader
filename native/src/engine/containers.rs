use std::fs;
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

    let url_re = Regex::new(r#"(?i)https?://[^\s<>"']+"#).map_err(|e| e.to_string())?;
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
