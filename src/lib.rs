use axum::{
    Json, Router,
    http::{HeaderValue, header},
    middleware::{self, Next},
    response::{Html, Response},
    extract::Request,
    routing::get,
};
use serde::Serialize;

const INDEX_HTML: &str = include_str!("index.html");

#[derive(Serialize)]
struct Health {
    status: &'static str,
    runtime: &'static str,
    framework: &'static str,
}

#[derive(Serialize)]
struct Project {
    name: &'static str,
    kind: &'static str,
    url: Option<&'static str>,
}

async fn home() -> Html<&'static str> {
    Html(INDEX_HTML)
}

async fn health() -> Json<Health> {
    Json(Health {
        status: "ok",
        runtime: "Rust",
        framework: "Axum",
    })
}

async fn projects() -> Json<Vec<Project>> {
    Json(vec![
        Project {
            name: "Pashe Achi",
            kind: "Help platform",
            url: Some("https://pashe-achi-ten.vercel.app"),
        },
        Project {
            name: "Brikho Bazar",
            kind: "Plant e-commerce",
            url: None,
        },
        Project {
            name: "Rust Portfolio",
            kind: "Portfolio",
            url: None,
        },
    ])
}

async fn security_headers(req: Request, next: Next) -> Response {
    let mut res = next.run(req).await;
    let h = res.headers_mut();
    h.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    h.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    h.insert(header::REFERRER_POLICY, HeaderValue::from_static("strict-origin-when-cross-origin"));
    h.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static(
            "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'self'; frame-ancestors 'none'",
        ),
    );
    h.insert(
        header::STRICT_TRANSPORT_SECURITY,
        HeaderValue::from_static("max-age=31536000; includeSubDomains"),
    );
    res
}

pub fn app() -> Router {
    Router::new()
        .route("/", get(home))
        .route("/api/health", get(health))
        .route("/api/projects", get(projects))
        .layer(middleware::from_fn(security_headers))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn health_is_ok() {
        let Json(body) = health().await;
        assert_eq!(body.status, "ok");
        assert_eq!(body.framework, "Axum");
    }
}
