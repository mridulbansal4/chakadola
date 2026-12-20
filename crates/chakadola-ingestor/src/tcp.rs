//! Raw AIS-140 TCP listener (:9140): newline-delimited frames, one JSON line reply per frame.

use crate::service::ingest_frame;
use crate::state::AppState;
use std::sync::Arc;
use std::sync::atomic::Ordering;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Semaphore;

const MAX_LINE: usize = 1024;
const MAX_DRAIN_BYTES: usize = 65_536;
const MAX_CONNECTIONS: usize = 512;
const READ_TIMEOUT: Duration = Duration::from_secs(15);
const WRITE_TIMEOUT: Duration = Duration::from_secs(5);
const DRAIN_TIMEOUT: Duration = Duration::from_millis(250);

struct ListeningGuard(Arc<std::sync::atomic::AtomicBool>);
impl Drop for ListeningGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Relaxed);
    }
}

struct ActiveConnGuard(Arc<std::sync::atomic::AtomicUsize>);
impl Drop for ActiveConnGuard {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::Relaxed);
    }
}

async fn write_reply(w: &mut tokio::net::tcp::OwnedWriteHalf, reply: &str) -> std::io::Result<()> {
    tokio::time::timeout(WRITE_TIMEOUT, async {
        w.write_all(reply.as_bytes()).await?;
        w.write_all(b"\n").await?;
        w.flush().await
    })
    .await
    .map_err(|_| std::io::Error::new(std::io::ErrorKind::TimedOut, "AIS-140 TCP write timeout"))?
}

pub async fn serve(listener: TcpListener, state: AppState) {
    state.tcp_listening.store(true, Ordering::Relaxed);
    let _listening_guard = ListeningGuard(Arc::clone(&state.tcp_listening));
    let sem = Arc::new(Semaphore::new(MAX_CONNECTIONS));
    loop {
        let Ok(permit) = Arc::clone(&sem).acquire_owned().await else {
            break;
        };
        match listener.accept().await {
            Ok((sock, peer)) => {
                let st = state.clone();
                st.tcp_active_connections.fetch_add(1, Ordering::Relaxed);
                let conn_guard = ActiveConnGuard(Arc::clone(&st.tcp_active_connections));
                tokio::spawn(async move {
                    let _permit = permit;
                    let _conn_guard = conn_guard;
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
            let reply = serde_json::json!({
                "error_code": "AIS140_FRAME_TOO_LONG",
                "error": "frame exceeds 1024 bytes"
            })
            .to_string();
            write_reply(&mut w, &reply).await?;
            // Drain finite oversized lines up to MAX_DRAIN_BYTES so a single noisy VLTD frame
            // does not drop a healthy persistent TCP stream; close immediately on stalled/DoS input.
            let mut drained = 0usize;
            let mut found_nl = false;
            let mut discard = Vec::with_capacity(1024);
            while drained < MAX_DRAIN_BYTES {
                discard.clear();
                let step = (MAX_DRAIN_BYTES - drained).min(4096) as u64;
                match tokio::time::timeout(
                    DRAIN_TIMEOUT,
                    (&mut reader).take(step).read_until(b'\n', &mut discard),
                )
                .await
                {
                    Ok(Ok(0)) | Err(_) => break,
                    Ok(Ok(k)) => {
                        drained += k;
                        if discard.last() == Some(&b'\n') {
                            found_nl = true;
                            break;
                        }
                    }
                    Ok(Err(e)) => return Err(e),
                }
            }
            if !found_nl {
                let _ = w.shutdown().await;
                break;
            }
            continue;
        }
        if buf.last() == Some(&b'\n') {
            buf.pop();
        }
        if buf.last() == Some(&b'\r') {
            buf.pop();
        }
        if buf.len() > MAX_LINE {
            let reply = serde_json::json!({
                "error_code": "AIS140_FRAME_TOO_LONG",
                "error": "frame exceeds 1024 bytes"
            })
            .to_string();
            write_reply(&mut w, &reply).await?;
            if !has_newline {
                let _ = w.shutdown().await;
                break;
            }
            continue;
        }
        let Ok(line_str) = std::str::from_utf8(&buf) else {
            let reply = serde_json::json!({
                "error_code": "AIS140_INVALID_UTF8",
                "error": "frame is not valid UTF-8"
            })
            .to_string();
            write_reply(&mut w, &reply).await?;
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
            Err(e) => {
                serde_json::json!({"error_code": e.code(), "error": e.to_string()}).to_string()
            }
        };
        write_reply(&mut w, &reply).await?;
        if !has_newline {
            break;
        }
    }
    Ok(())
}
