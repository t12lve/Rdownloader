use std::sync::Arc;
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

pub struct RDownloaderApp {
    _runtime: Arc<Runtime>,
    tab: Tab,
    registry: HosterRegistry,
    packagizer: PackagizerEngine,
    link_input: String,
    last_report: Option<AnalysisReport>,
    hoster_search: String,
    merge_mirrors: bool,
}

impl RDownloaderApp {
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

impl eframe::App for RDownloaderApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        egui::SidePanel::left("sidebar").exact_width(220.0).show(ctx, |ui| {
            ui.add_space(12.0);
            ui.heading("RDownloader");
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
