//! Typed application error mapped to RFC 9457 `application/problem+json`.

use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{FromRequest, FromRequestParts};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{detail}")]
    BadRequest { code: &'static str, detail: String },
    #[error("{detail}")]
    Unprocessable { code: &'static str, detail: String },
    #[error("{0}")]
    NotFound(String),
    #[error("{0}")]
    Internal(String),
    #[error("{detail}")]
    Conflict { code: &'static str, detail: String },
    #[error("{detail}")]
    Unauthorized { code: &'static str, detail: String },
    #[error("{detail}")]
    Forbidden { code: &'static str, detail: String },
    #[error("{detail}")]
    Rejection {
        status: StatusCode,
        title: &'static str,
        code: &'static str,
        detail: String,
    },
}

impl AppError {
    pub fn bad_request(code: &'static str, detail: impl Into<String>) -> Self {
        Self::BadRequest {
            code,
            detail: detail.into(),
        }
    }
    pub fn conflict(code: &'static str, detail: impl Into<String>) -> Self {
        Self::Conflict {
            code,
            detail: detail.into(),
        }
    }
    pub fn unauthorized(code: &'static str, detail: impl Into<String>) -> Self {
        Self::Unauthorized {
            code,
            detail: detail.into(),
        }
    }
    pub fn forbidden(code: &'static str, detail: impl Into<String>) -> Self {
        Self::Forbidden {
            code,
            detail: detail.into(),
        }
    }
    pub fn unprocessable(code: &'static str, detail: impl Into<String>) -> Self {
        Self::Unprocessable {
            code,
            detail: detail.into(),
        }
    }

    fn parts(&self) -> (StatusCode, &'static str, &'static str) {
        match self {
            Self::BadRequest { code, .. } => (StatusCode::BAD_REQUEST, "Bad Request", code),
            Self::Unprocessable { code, .. } => (
                StatusCode::UNPROCESSABLE_ENTITY,
                "Unprocessable Content",
                code,
            ),
            Self::NotFound(_) => (StatusCode::NOT_FOUND, "Not Found", "NOT_FOUND"),
            Self::Internal(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "Internal Server Error",
                "INTERNAL",
            ),
            Self::Conflict { code, .. } => (StatusCode::CONFLICT, "Conflict", code),
            Self::Unauthorized { code, .. } => (StatusCode::UNAUTHORIZED, "Unauthorized", code),
            Self::Forbidden { code, .. } => (StatusCode::FORBIDDEN, "Forbidden", code),
            Self::Rejection {
                status,
                title,
                code,
                ..
            } => (*status, title, code),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, title, code) = self.parts();
        if status.is_server_error() {
            tracing::error!(error = %self, "request failed");
        }
        let body = json!({
            "type": format!("https://chakadola.in/problems/{}", code.to_lowercase().replace('_', "-")),
            "title": title,
            "status": status.as_u16(),
            "detail": self.to_string(),
            "error_code": code,
        });
        (
            status,
            [(header::CONTENT_TYPE, "application/problem+json")],
            body.to_string(),
        )
            .into_response()
    }
}

impl From<JsonRejection> for AppError {
    fn from(r: JsonRejection) -> Self {
        let status = r.status();
        let (title, code) = if status == StatusCode::PAYLOAD_TOO_LARGE {
            ("Payload Too Large", "PAYLOAD_TOO_LARGE")
        } else {
            ("Invalid Request Body", "INVALID_REQUEST_BODY")
        };
        Self::Rejection {
            status,
            title,
            code,
            detail: r.body_text(),
        }
    }
}

impl From<axum::extract::rejection::PathRejection> for AppError {
    fn from(r: axum::extract::rejection::PathRejection) -> Self {
        Self::Rejection {
            status: r.status(),
            title: "Invalid Path Parameter",
            code: "INVALID_PATH_PARAM",
            detail: r.body_text(),
        }
    }
}

/// Path extractor whose rejections are problem+json.
#[derive(Debug, FromRequestParts)]
#[from_request(via(axum::extract::Path), rejection(AppError))]
pub struct ApiPath<T>(pub T);

impl From<QueryRejection> for AppError {
    fn from(r: QueryRejection) -> Self {
        Self::Rejection {
            status: r.status(),
            title: "Invalid Query Parameters",
            code: "INVALID_QUERY_PARAMS",
            detail: r.body_text(),
        }
    }
}

/// JSON extractor whose rejections are problem+json.
#[derive(Debug, FromRequest)]
#[from_request(via(axum::Json), rejection(AppError))]
pub struct ApiJson<T>(pub T);

/// Query extractor whose rejections are problem+json.
#[derive(Debug, FromRequestParts)]
#[from_request(via(axum::extract::Query), rejection(AppError))]
pub struct ApiQuery<T>(pub T);
