use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use tauri::Manager;

const MAX_INVOICE_BYTES: usize = 10 * 1024 * 1024;

fn invoices_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let root = base.join("Facturas");
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    Ok(root)
}

fn is_valid_month_folder(month: &str) -> bool {
    let bytes = month.as_bytes();
    bytes.len() == 7
        && bytes[4] == b'-'
        && bytes[0..4].iter().all(|b| b.is_ascii_digit())
        && bytes[5..7].iter().all(|b| b.is_ascii_digit())
}

fn sanitize_filename(name: &str) -> String {
    let base_name = Path::new(name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("factura.bin");
    let cleaned: String = base_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.is_empty() || cleaned.starts_with('.') {
        "factura.bin".to_string()
    } else {
        cleaned.chars().take(120).collect()
    }
}

fn resolve_safe_relative(root: &Path, relative_path: &str) -> Result<PathBuf, String> {
    if relative_path.is_empty() || relative_path.contains(':') {
        return Err("Ruta de comprobante inválida.".to_string());
    }
    let rel = Path::new(relative_path);
    for comp in rel.components() {
        match comp {
            Component::Normal(_) => {}
            _ => return Err("Ruta de comprobante no permitida.".to_string()),
        }
    }
    let root_canon = root.canonicalize().map_err(|e| e.to_string())?;
    let target = root.join(rel).canonicalize().map_err(|e| e.to_string())?;
    if !target.starts_with(&root_canon) {
        return Err("Acceso fuera de la carpeta de Facturas denegado.".to_string());
    }
    Ok(target)
}

#[tauri::command]
fn save_invoice_file(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
    month_folder: String,
) -> Result<String, String> {
    if !is_valid_month_folder(&month_folder) {
        return Err("Carpeta mensual inválida (use AAAA-MM).".to_string());
    }
    if bytes.is_empty() || bytes.len() > MAX_INVOICE_BYTES {
        return Err("El archivo debe pesar entre 1 byte y 10 MB.".to_string());
    }

    let root = invoices_root(&app)?;
    let month_dir = root.join(&month_folder);
    fs::create_dir_all(&month_dir).map_err(|e| e.to_string())?;

    let safe_name = sanitize_filename(&filename);
    let target = month_dir.join(&safe_name);
    fs::write(&target, bytes).map_err(|e| e.to_string())?;

    Ok(format!("{month_folder}/{safe_name}"))
}

#[tauri::command]
fn open_invoices_folder(app: tauri::AppHandle) -> Result<(), String> {
    let root = invoices_root(&app)?;

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&root)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&root)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&root)
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[tauri::command]
fn read_invoice_bytes(app: tauri::AppHandle, relative_path: String) -> Result<Vec<u8>, String> {
    let root = invoices_root(&app)?;
    let target = resolve_safe_relative(&root, &relative_path)?;
    fs::read(&target).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            save_invoice_file,
            open_invoices_folder,
            read_invoice_bytes
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
