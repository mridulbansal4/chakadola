use chakadola_ingestor::{AppState, Config, build_router, tcp};
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();
    let config = Config::from_env();
    let state = AppState::new(config.clone());

    let tcp_listener = TcpListener::bind(("0.0.0.0", config.tcp_port)).await?;
    tracing::info!(port = config.tcp_port, "AIS-140 raw TCP listener up");
    tokio::spawn(tcp::serve(tcp_listener, state.clone()));

    let http = TcpListener::bind(&config.http_bind).await?;
    tracing::info!(bind = %config.http_bind, strict_checksum = config.checksum_strict, "chakadola-ingestor HTTP up");
    axum::serve(http, build_router(state))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
}
