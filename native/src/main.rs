#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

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

    // Mode connecteur MCP natif (stdio JSON-RPC 2.0) : rdownloader --mcp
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
            .with_title("RDownloader — Gestionnaire de téléchargements natif")
            .with_inner_size([1360.0, 860.0])
            .with_min_inner_size([960.0, 620.0]),
        ..Default::default()
    };

    eframe::run_native(
        "RDownloader",
        native_options,
        Box::new(move |cc| Ok(Box::new(ui::app::RDownloaderApp::new(cc, runtime)))),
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
