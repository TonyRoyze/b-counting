#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
async fn scan_receipt_zip(app: tauri::AppHandle) -> Result<Option<serde_json::Value>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        use tauri_plugin_dialog::DialogExt;
        let Some(file) = app
            .dialog()
            .file()
            .add_filter("WhatsApp ZIP export", &["zip"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = file.into_path().map_err(|error| error.to_string())?;
        let request = b_counting_receipt_scanner::receipt_scan::scan_export(&path)?;
        b_counting_receipt_scanner::receipt_scan::classify(&request, "default").map(Some)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![scan_receipt_zip, open_auth_browser])
        .run(tauri::generate_context!())
        .expect("failed to run B Counting");
}

#[tauri::command]
fn open_auth_browser(app: tauri::AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let parsed = tauri::Url::parse(&url).map_err(|error| error.to_string())?;
    if parsed.scheme() != "https" && !(parsed.scheme() == "http" && parsed.host_str() == Some("localhost")) {
        return Err("Sign-in requires HTTPS or localhost".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|error| error.to_string())
}
