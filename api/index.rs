use rudro_portfolio::app;
use tower::ServiceBuilder;
use vercel_runtime::{Error, axum::VercelLayer, run};

#[tokio::main]
async fn main() -> Result<(), Error> {
    let service = ServiceBuilder::new().layer(VercelLayer::new()).service(app());
    run(service).await
}
