use std::path::{Path, PathBuf};
use std::sync::Arc;
use futures_util::StreamExt;
use reqwest::Client;
use sha2::{Digest, Sha256};
use tokio::fs::{File, OpenOptions};
use tokio::io::{AsyncSeekExt, AsyncWriteExt, SeekFrom};
use tokio::sync::Semaphore;

pub struct ChunkDownloadConfig {
    pub max_chunks: usize,
    pub destination: PathBuf,
    pub verify_sha256: bool,
}

/// Télécharge un fichier en plusieurs segments HTTP Range parallèles avec bascule miroir.
pub async fn download_with_mirrors(
    client: &Client,
    mirror_urls: &[String],
    cfg: &ChunkDownloadConfig,
) -> Result<Option<String>, String> {
    let mut last_err = String::from("Aucun miroir disponible");

    for url in mirror_urls {
        match download_single_url(client, url, cfg).await {
            Ok(checksum) => return Ok(checksum),
            Err(err) => {
                tracing::warn!("Échec sur {url}: {err} — tentative sur le miroir suivant");
                last_err = err;
            }
        }
    }

    Err(last_err)
}

async fn download_single_url(
    client: &Client,
    url: &str,
    cfg: &ChunkDownloadConfig,
) -> Result<Option<String>, String> {
    let head = client.head(url).send().await.map_err(|e| e.to_string())?;
    if !head.status().is_success() {
        return Err(format!("HTTP {}", head.status()));
    }

    let total_size = head
        .headers()
        .get(reqwest::header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);

    let accept_ranges = head
        .headers()
        .get(reqwest::header::ACCEPT_RANGES)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.eq_ignore_ascii_case("bytes"))
        .unwrap_or(false);

    if let Some(parent) = cfg.destination.parent() {
        tokio::fs::create_dir_all(parent).await.map_err(|e| e.to_string())?;
    }

    if !accept_ranges || total_size < 2 * 1024 * 1024 || cfg.max_chunks <= 1 {
        stream_single(client, url, &cfg.destination).await?;
    } else {
        let file = File::create(&cfg.destination).await.map_err(|e| e.to_string())?;
        file.set_len(total_size).await.map_err(|e| e.to_string())?;
        drop(file);

        let chunk_count = cfg.max_chunks.min(16);
        let chunk_size = total_size / chunk_count as u64;
        let semaphore = Arc::new(Semaphore::new(chunk_count));
        let mut handles = Vec::with_capacity(chunk_count);

        for i in 0..chunk_count {
            let start = i as u64 * chunk_size;
            let end = if i == chunk_count - 1 {
                total_size - 1
            } else {
                start + chunk_size - 1
            };
            let c = client.clone();
            let u = url.to_string();
            let dest = cfg.destination.clone();
            let sem = semaphore.clone();

            handles.push(tokio::spawn(async move {
                let _permit = sem.acquire_owned().await.map_err(|e| e.to_string())?;
                download_chunk(&c, &u, &dest, start, end).await
            }));
        }

        for h in handles {
            h.await.map_err(|e| e.to_string())??;
        }
    }

    if cfg.verify_sha256 {
        let hash = compute_sha256(&cfg.destination).await?;
        Ok(Some(hash))
    } else {
        Ok(None)
    }
}

async fn download_chunk(
    client: &Client,
    url: &str,
    dest: &Path,
    start: u64,
    end: u64,
) -> Result<(), String> {
    let resp = client
        .get(url)
        .header(reqwest::header::RANGE, format!("bytes={start}-{end}"))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let mut file = OpenOptions::new()
        .write(true)
        .open(dest)
        .await
        .map_err(|e| e.to_string())?;
    file.seek(SeekFrom::Start(start)).await.map_err(|e| e.to_string())?;

    let mut stream = resp.bytes_stream();
    while let Some(bytes) = stream.next().await {
        let chunk = bytes.map_err(|e| e.to_string())?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

async fn stream_single(client: &Client, url: &str, dest: &Path) -> Result<(), String> {
    let resp = client.get(url).send().await.map_err(|e| e.to_string())?;
    let mut file = File::create(dest).await.map_err(|e| e.to_string())?;
    let mut stream = resp.bytes_stream();
    while let Some(bytes) = stream.next().await {
        let chunk = bytes.map_err(|e| e.to_string())?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

async fn compute_sha256(path: &Path) -> Result<String, String> {
    let data = tokio::fs::read(path).await.map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    hasher.update(&data);
    Ok(hex::encode(hasher.finalize()))
}
