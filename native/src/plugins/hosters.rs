use serde::{Deserialize, Serialize};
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
