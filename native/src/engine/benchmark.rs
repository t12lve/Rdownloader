use std::path::Path;
use std::time::Instant;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tokio::fs::{self, File};
use tokio::io::{AsyncSeekExt, AsyncWriteExt, SeekFrom};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum PerformanceProfile {
    Discret,
    Moyen,
    Max,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum StorageTier {
    Hdd,
    SsdSata,
    Nvme,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileConfig {
    pub profile: PerformanceProfile,
    pub max_concurrent_downloads: usize,
    pub max_chunks_per_file: usize,
    pub speed_limit_kbps: u64, // 0 = illimité
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkReport {
    pub disk_write_mbps: u64,
    pub disk_random_iops: u64,
    pub storage_tier: StorageTier,
    pub network_download_mbps: u64,
    pub network_latency_ms: u64,
    pub recommended: PerformanceProfile,
    pub profiles: Vec<ProfileConfig>,
}

/// Mesure réelle sur le dossier de téléchargement cible (écriture séquentielle + 4K aléatoire)
/// et sonde HTTP pour recommander automatiquement le profil Discret, Moyen ou Max.
pub async fn run_hardware_benchmark(target_dir: &Path, probe_url: &str) -> Result<BenchmarkReport, String> {
    fs::create_dir_all(target_dir).await.map_err(|e| e.to_string())?;
    let bench_file = target_dir.join(".rdownloader_bench.tmp");

    // 1. Test écriture séquentielle 32 Mo + fsync matériel
    let block = vec![0xA5u8; 4 * 1024 * 1024];
    let t_seq = Instant::now();
    {
        let mut f = File::create(&bench_file).await.map_err(|e| e.to_string())?;
        for _ in 0..8 {
            f.write_all(&block).await.map_err(|e| e.to_string())?;
        }
        f.sync_data().await.map_err(|e| e.to_string())?;
    }
    let seq_secs = t_seq.elapsed().as_secs_f64().max(0.005);
    let disk_write_mbps = (32.0 / seq_secs).round() as u64;

    // 2. Test accès aléatoire 4 Ko (estimation IOPS HDD vs SSD vs NVMe)
    let page = [0x5Au8; 4096];
    let ops = 64u64;
    let t_rand = Instant::now();
    {
        let mut f = tokio::fs::OpenOptions::new()
            .write(true)
            .open(&bench_file)
            .await
            .map_err(|e| e.to_string())?;
        for i in 0..ops {
            let offset = (i * 4096 * 37) % (31 * 1024 * 1024);
            f.seek(SeekFrom::Start(offset)).await.map_err(|e| e.to_string())?;
            f.write_all(&page).await.map_err(|e| e.to_string())?;
        }
        f.sync_data().await.map_err(|e| e.to_string())?;
    }
    let _ = fs::remove_file(&bench_file).await;
    let rand_secs = t_rand.elapsed().as_secs_f64().max(0.001);
    let disk_random_iops = ((ops as f64) / rand_secs).round() as u64;

    let storage_tier = if disk_write_mbps >= 600 && disk_random_iops >= 15_000 {
        StorageTier::Nvme
    } else if disk_write_mbps >= 180 && disk_random_iops >= 4_000 {
        StorageTier::SsdSata
    } else {
        StorageTier::Hdd
    };

    // 3. Test latence et débit réseau
    let client = Client::builder().user_agent("RDownloader/1.0").build().map_err(|e| e.to_string())?;
    let t_net = Instant::now();
    let resp = client.get(probe_url).send().await.map_err(|e| e.to_string())?;
    let latency_ms = t_net.elapsed().as_millis() as u64;
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    let net_secs = t_net.elapsed().as_secs_f64().max(0.01);
    let network_download_mbps = (((bytes.len() as f64) * 8.0) / (net_secs * 1_000_000.0)).round().max(10.0) as u64;

    let measured_kbps = (network_download_mbps * 1000) / 8;
    let (moy_c, moy_ch, max_c, max_ch) = match storage_tier {
        StorageTier::Hdd => (2, 4, 3, 6),
        StorageTier::SsdSata => (3, 8, 5, 12),
        StorageTier::Nvme => (4, 8, 8, 16),
    };

    let profiles = vec![
        ProfileConfig {
            profile: PerformanceProfile::Discret,
            max_concurrent_downloads: 1,
            max_chunks_per_file: 2,
            speed_limit_kbps: (measured_kbps / 4).max(512),
        },
        ProfileConfig {
            profile: PerformanceProfile::Moyen,
            max_concurrent_downloads: moy_c,
            max_chunks_per_file: moy_ch,
            speed_limit_kbps: if network_download_mbps >= 20 { (measured_kbps * 7) / 10 } else { 0 },
        },
        ProfileConfig {
            profile: PerformanceProfile::Max,
            max_concurrent_downloads: max_c,
            max_chunks_per_file: max_ch,
            speed_limit_kbps: 0,
        },
    ];

    let recommended = if network_download_mbps < 25 || latency_ms >= 120 || disk_write_mbps < 60 {
        PerformanceProfile::Discret
    } else if matches!(storage_tier, StorageTier::Nvme | StorageTier::SsdSata)
        && disk_write_mbps >= 320
        && network_download_mbps >= 150
        && latency_ms < 60
    {
        PerformanceProfile::Max
    } else {
        PerformanceProfile::Moyen
    };

    Ok(BenchmarkReport {
        disk_write_mbps,
        disk_random_iops,
        storage_tier,
        network_download_mbps,
        network_latency_ms: latency_ms,
        recommended,
        profiles,
    })
}
