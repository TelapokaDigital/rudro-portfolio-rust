# Rudro Portfolio — Rust

Portfolio of MD Ratin Ahmed Rudro, built with Rust + Axum and deployed on Vercel as a Rust Function.

- `src/lib.rs` — Axum router (`/`, `/api/health`, `/api/projects`)
- `src/index.html` — the page, embedded into the binary
- `api/index.rs` — thin Vercel adapter
- `vercel.json` — rewrites all routes to the Rust function

Deploy: push to GitHub; Vercel builds and deploys automatically.
