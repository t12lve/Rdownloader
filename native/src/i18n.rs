use std::collections::HashMap;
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
