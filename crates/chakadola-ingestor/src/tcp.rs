//! Raw AIS-140 TCP listener (:9140): newline-delimited frames, one JSON line reply per frame.

use crate::service::ingest_frame;
use crate::state::AppState;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

const MAX_LINE: usize = 1024;

pub async fn serve(listener: TcpListener, state: AppState) {
    loop {
        match listener.accept().await {
            Ok((sock, peer)) => {
                let st = state.clone();
                tokio::spawn(async move {
                    if let Err(e) = handle(sock, &st, &peer.to_string()).await {
                        tracing::debug!(%peer, error = %e, "AIS-140 TCP session ended");
                    }
                });
            }
            Err(e) => tracing::warn!(error = %e, "AIS-140 TCP accept failed"),
        }
    }
}

async fn handle(sock: TcpStream, state: &AppState, peer: &str) -> std::io::Result<()> {
    let (r, mut w) = sock.into_split();
    let mut lines = BufReader::new(r).lines();
    let gateway = format!("TCP_9140:{peer}");
    while let Some(line) = lines.next_line().await? {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let reply = if line.len() > MAX_LINE {
            serde_json::json!({"error_code": "AIS140_FRAME_TOO_LONG"}).to_string()
        } else {
            match ingest_frame(state, &gateway, line) {
                Ok(r) => serde_json::to_string(&r).unwrap_or_default(),
                Err(e) => serde_json::json!({"error": e.to_string()}).to_string(),
            }
        };
        w.write_all(reply.as_bytes()).await?;
        w.write_all(b"\n").await?;
    }
    Ok(())
}
