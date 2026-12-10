use axum::{Json, Router, response::Html, routing::get};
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

pub fn app() -> Router {
    Router::new()
        .route("/", get(home))
        .route("/api/health", get(health))
        .route("/api/projects", get(projects))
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
