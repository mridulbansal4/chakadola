//! Raw AIS-140 TCP listener (:9140): newline-delimited frames, one JSON line reply per frame.

use crate::service::ingest_frame;
use crate::state::AppState;
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Semaphore;

const MAX_LINE: usize = 1024;
const MAX_CONNECTIONS: usize = 512;
const READ_TIMEOUT: Duration = Duration::from_secs(15);

pub async fn serve(listener: TcpListener, state: AppState) {
    let sem = Arc::new(Semaphore::new(MAX_CONNECTIONS));
    loop {
        let Ok(permit) = Arc::clone(&sem).acquire_owned().await else {
            break;
        };
        match listener.accept().await {
            Ok((sock, peer)) => {
                let st = state.clone();
                tokio::spawn(async move {
                    let _permit = permit;
                    if let Err(e) = handle(sock, &st, &peer.to_string()).await {
                        tracing::debug!(%peer, error = %e, "AIS-140 TCP session ended");
                    }
                });
            }
            Err(e) => {
                drop(permit);
                tracing::warn!(error = %e, "AIS-140 TCP accept failed");
            }
        }
    }
}

async fn handle(sock: TcpStream, state: &AppState, peer: &str) -> std::io::Result<()> {
    let (r, mut w) = sock.into_split();
    let mut reader = BufReader::new(r);
    let gateway = format!("TCP_9140:{peer}");
    let mut buf = Vec::with_capacity(256);
    loop {
        buf.clear();
        let read_res = tokio::time::timeout(
            READ_TIMEOUT,
            (&mut reader)
                .take((MAX_LINE + 2) as u64)
                .read_until(b'\n', &mut buf),
        )
        .await;
        let n = match read_res {
            Ok(Ok(0)) => break,
            Ok(Ok(n)) => n,
            Ok(Err(e)) => return Err(e),
            Err(_) => {
                tracing::debug!(%peer, "AIS-140 TCP session idle timeout");
                break;
            }
        };
        let has_newline = buf.last() == Some(&b'\n');
        if !has_newline && n >= MAX_LINE + 2 {
            let reply = serde_json::json!({"error_code": "AIS140_FRAME_TOO_LONG"}).to_string();
            w.write_all(reply.as_bytes()).await?;
            w.write_all(b"\n").await?;
            let _ = w.shutdown().await;
            break;
        }
        if buf.last() == Some(&b'\n') {
            buf.pop();
        }
        if buf.last() == Some(&b'\r') {
            buf.pop();
        }
        if buf.len() > MAX_LINE {
            let reply = serde_json::json!({"error_code": "AIS140_FRAME_TOO_LONG"}).to_string();
            w.write_all(reply.as_bytes()).await?;
            w.write_all(b"\n").await?;
            if !has_newline {
                let _ = w.shutdown().await;
                break;
            }
            continue;
        }
        let Ok(line_str) = std::str::from_utf8(&buf) else {
            let reply = serde_json::json!({"error_code": "AIS140_INVALID_UTF8"}).to_string();
            w.write_all(reply.as_bytes()).await?;
            w.write_all(b"\n").await?;
            if !has_newline {
                break;
            }
            continue;
        };
        let line = line_str.trim();
        if line.is_empty() {
            if !has_newline {
                break;
            }
            continue;
        }
        let reply = match ingest_frame(state, &gateway, line) {
            Ok(r) => serde_json::to_string(&r).unwrap_or_default(),
            Err(e) => serde_json::json!({"error": e.to_string()}).to_string(),
        };
        w.write_all(reply.as_bytes()).await?;
        w.write_all(b"\n").await?;
        if !has_newline {
            break;
        }
    }
    Ok(())
}
