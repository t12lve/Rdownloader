use std::fs::{self, OpenOptions};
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
