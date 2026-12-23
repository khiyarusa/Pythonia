mod native_io;

use serde::Serialize;
use tauri::Manager;

#[derive(Serialize)]
struct AppInfo {
    name: &'static str,
    version: &'static str,
    platform: &'static str,
    api_version: u32,
}

/// Typed, versioned identity command used by the desktop/Android UI and smoke tests.
#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo {
        name: "Pythonia",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        api_version: 1,
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CoreInfo {
    api_version: u32,
    name: &'static str,
    version: &'static str,
    platform: &'static str,
    /// Honest note: the Python-aware core (IR/codegen/validator) stays in JS
    /// because measurements showed IPC overhead outweighs Rust rewrites.
    core: &'static str,
}

#[tauri::command]
fn core_info() -> CoreInfo {
    CoreInfo {
        api_version: 1,
        name: "Pythonia",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        core: "javascript+native-io",
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveOutcome {
    ok: bool,
    path: Option<String>,
    location: &'static str,
    error: Option<&'static str>,
}

/// Saves an exported project file using the OS-safe app folders without
/// requesting storage permissions. Invalid input returns a typed error code;
/// this command never panics on user input.
#[tauri::command]
fn save_export_file(app: tauri::AppHandle, name: String, data_base64: String) -> SaveOutcome {
    let bytes = match native_io::decode_base64(&data_base64) {
        Some(b) => b,
        None => {
            return SaveOutcome {
                ok: false,
                path: None,
                location: "none",
                error: Some("bad_data"),
            }
        }
    };
    let attempts: Vec<(&'static str, Option<std::path::PathBuf>)> = vec![
        ("downloads", app.path().download_dir().ok()),
        ("documents", app.path().document_dir().ok()),
        ("app_storage", app.path().app_data_dir().ok().map(|d| d.join("exports"))),
    ];
    let mut last_err = "cannot_save_file";
    for (label, dir) in attempts {
        if let Some(dir) = dir {
            match native_io::write_atomic(&dir, &name, &bytes) {
                Ok(path) => {
                    return SaveOutcome {
                        ok: true,
                        path: Some(path.to_string_lossy().to_string()),
                        location: label,
                        error: None,
                    }
                }
                Err(code) => last_err = code,
            }
        }
    }
    SaveOutcome {
        ok: false,
        path: None,
        location: "none",
        error: Some(last_err),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info, core_info, save_export_file])
        .run(tauri::generate_context!())
        .expect("error while running Pythonia shell");
}
