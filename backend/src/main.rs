use axum::{
    extract::State,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;
use std::time::Duration;
use tower_http::cors::CorsLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};
use sqlx::sqlite::{SqlitePool, SqlitePoolOptions};
use tempfile::NamedTempFile;
use std::io::Write;
use tokio::process::Command as AsyncCommand;
use tokio::time::timeout;

#[derive(Debug, Serialize, Deserialize)]
struct ExecuteRequest {
    code: String,
    language: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct ExecuteResponse {
    stdout: String,
    stderr: String,
    exit_code: Option<i32>,
    error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, sqlx::FromRow)]
struct Problem {
    id: String,
    title: String,
    description: String,
    difficulty: String,
    language: String,
    initial_code: String,
    test_cases: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct CoachRequest {
    code: String,
    problem_description: String,
    difficulty: String,
    api_key: Option<String>,
    local_ai_url: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct CoachResponse {
    feedback: String,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::registry()
        .with(tracing_subscriber::fmt::layer())
        .init();

    dotenvy::dotenv().ok();
let database_url = std::env::var("DATABASE_URL")
    .unwrap_or_else(|_| "sqlite:/app/data/coding_trainer.db".to_string());

tracing::info!("Attempting to connect to database: {}", database_url);

// Extract path and ensure directory exists
let path_str = database_url
    .trim_start_matches("sqlite://")
    .trim_start_matches("sqlite:");

let path = std::path::Path::new(path_str);
if let Some(parent) = path.parent() {
    if !parent.as_os_str().is_empty() {
        if !parent.exists() {
            tracing::info!("Creating database directory: {:?}", parent);
            std::fs::create_dir_all(parent)?;
        }

        // Test writability
        let test_file = parent.join(".write_test");
        match std::fs::File::create(&test_file) {
            Ok(_) => {
                tracing::info!("Database directory {:?} is writable", parent);
                std::fs::remove_file(test_file)?;
            },
            Err(e) => {
                tracing::error!("Database directory {:?} is NOT writable: {}", parent, e);
                return Err(format!("Database directory not writable: {}", e).into());
            }
        }
    }
}

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;

    let app = Router::new()
        .route("/health", get(health_check))
        .route("/problems", get(list_problems))
        .route("/execute", post(execute_code))
        .route("/coach", post(coach_feedback))
        .layer(CorsLayer::permissive())
        .with_state(pool);

    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".to_string());
    let addr: SocketAddr = format!("0.0.0.0:{}", port).parse()?;
    
    tracing::info!("Listening on {}", addr);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

async fn health_check() -> &'static str {
    "OK"
}

async fn list_problems(
    State(pool): State<SqlitePool>,
) -> Json<Vec<Problem>> {
    let problems = sqlx::query_as::<_, Problem>("SELECT * FROM problems")
        .fetch_all(&pool)
        .await
        .unwrap_or_default();
    Json(problems)
}

async fn coach_feedback(
    Json(payload): Json<CoachRequest>,
) -> Json<CoachResponse> {
    if let Some(url) = payload.local_ai_url {
        let client = reqwest::Client::new();
        let prompt = format!(
            "Eres un coach de programación tipo 'Forza Motorsport' (intenso, técnico, motivador). 
             Dificultad actual: {}. 
             Problema: {}. 
             Código del usuario: {}. 
             Da un consejo muy corto (máximo 2 frases) sobre cómo va el usuario.",
            payload.difficulty, payload.problem_description, payload.code
        );

        let body = serde_json::json!({
            "model": "llama3",
            "prompt": prompt,
            "stream": false
        });

        match client.post(format!("{}/api/generate", url)).json(&body).send().await {
            Ok(resp) => {
                if let Ok(json) = resp.json::<serde_json::Value>().await {
                    let feedback = json["response"].as_str().unwrap_or("Sigue así, vas por buen camino.").to_string();
                    return Json(CoachResponse { feedback });
                }
            }
            Err(_) => {
                return Json(CoachResponse { feedback: "No pude contactar a tu coach local. ¿Está Ollama encendido?".to_string() });
            }
        }
    }

    Json(CoachResponse {
        feedback: "¡Dale caña! Recuerda optimizar tu lógica para el modo ".to_string() + &payload.difficulty,
    })
}

async fn execute_code(
    State(_pool): State<SqlitePool>,
    Json(payload): Json<ExecuteRequest>,
) -> Json<ExecuteResponse> {
    let (cmd, _ext) = match payload.language.as_str() {
        "javascript" | "typescript" => ("node", "js"),
        "python" => ("python3", "py"),
        _ => return Json(ExecuteResponse {
            stdout: "".to_string(),
            stderr: "".to_string(),
            exit_code: None,
            error: Some("Unsupported language".to_string()),
        }),
    };

    let mut temp_file = match NamedTempFile::new() {
        Ok(f) => f,
        Err(e) => return Json(ExecuteResponse {
            stdout: "".to_string(),
            stderr: "".to_string(),
            exit_code: None,
            error: Some(format!("Failed to create temp file: {}", e)),
        }),
    };

    if let Err(e) = write!(temp_file, "{}", payload.code) {
        return Json(ExecuteResponse {
            stdout: "".to_string(),
            stderr: "".to_string(),
            exit_code: None,
            error: Some(format!("Failed to write code to temp file: {}", e)),
        });
    }

    let path = temp_file.path().to_str().unwrap().to_string();
    
    let process = AsyncCommand::new(cmd)
        .arg(&path)
        .output();

    match timeout(Duration::from_secs(5), process).await {
        Ok(Ok(output)) => {
            Json(ExecuteResponse {
                stdout: String::from_utf8_lossy(&output.stdout).to_string(),
                stderr: String::from_utf8_lossy(&output.stderr).to_string(),
                exit_code: output.status.code(),
                error: None,
            })
        }
        Ok(Err(e)) => {
            Json(ExecuteResponse {
                stdout: "".to_string(),
                stderr: "".to_string(),
                exit_code: None,
                error: Some(format!("Execution failed: {}", e)),
            })
        }
        Err(_) => {
            Json(ExecuteResponse {
                stdout: "".to_string(),
                stderr: "".to_string(),
                exit_code: None,
                error: Some("Execution timed out (5s)".to_string()),
            })
        }
    }
}
