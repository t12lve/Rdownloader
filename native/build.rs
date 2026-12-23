// Embeds installer/rdownloader.ico directly into rdownloader.exe on Windows
fn main() {
    #[cfg(windows)]
    {
        let icon_path = if std::path::Path::new("installer/rdownloader.ico").exists() {
            "installer/rdownloader.ico"
        } else {
            "../installer/rdownloader.ico"
        };
        let mut res = winres::WindowsResource::new();
        res.set_icon(icon_path);
        res.set("ProductName", "RDownloader");
        res.set("FileDescription", "RDownloader — Gestionnaire de téléchargements natif Rust");
        res.set("LegalCopyright", "MIT OR Apache-2.0");
        let _ = res.compile();
    }
}
