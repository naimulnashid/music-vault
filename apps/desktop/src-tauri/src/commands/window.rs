use tauri::{AppHandle, Manager, Theme, WebviewUrl, WebviewWindowBuilder};

use crate::db::{queries, Db};

const MINI_W: f64 = 400.0;
const MINI_H: f64 = 132.0;

/// Toggles the always-on-top mini player: opens it (hiding the main window)
/// or closes it (the Destroyed handler in lib.rs restores the main window).
///
/// Must stay `async`: a synchronous command runs on the main thread, and
/// building a webview window there deadlocks on Windows (the app froze).
#[tauri::command]
pub async fn mini_toggle(app: AppHandle) -> Result<(), String> {
    if let Some(mini) = app.get_webview_window("mini") {
        mini.close().map_err(|e| e.to_string())?;
        return Ok(());
    }

    let mut builder = WebviewWindowBuilder::new(&app, "mini", WebviewUrl::App("index.html".into()))
        .title("Music Vault Mini")
        .inner_size(MINI_W, MINI_H)
        .resizable(false)
        .maximizable(false)
        .decorations(false)
        .always_on_top(true);

    // Default to the top-right corner of the primary monitor.
    if let Ok(Some(monitor)) = app.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size().to_logical::<f64>(scale);
        let pos = monitor.position().to_logical::<f64>(scale);
        builder = builder.position(pos.x + size.width - MINI_W - 16.0, pos.y + 16.0);
    }

    builder.build().map_err(|e| e.to_string())?;

    if let Some(main) = app.get_webview_window("main") {
        let _ = main.hide();
    }
    Ok(())
}

/// Brings the main window back (mini player closed, second app launch, …).
pub fn show_main(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
}

fn parse_theme(name: &str) -> Option<Theme> {
    match name {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    }
}

/// The theme the saved settings pin, or None to follow Windows. Nothing saved
/// yet means the app's default, dark.
fn saved_theme(json: Option<&str>) -> Option<Theme> {
    let saved: serde_json::Value = json.and_then(|j| serde_json::from_str(j).ok()).unwrap_or_default();
    if saved["followSystemTheme"].as_bool() == Some(true) {
        return None;
    }
    saved["theme"].as_str().and_then(parse_theme).or(Some(Theme::Dark))
}

pub fn apply_saved_theme(app: &AppHandle, db: &Db) {
    let json = queries::get_setting(&db.0.lock().expect("db lock"), "settings").ok().flatten();
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.set_theme(saved_theme(json.as_deref()));
    }
}

/// "#rrggbb", or the "#rgb" the CSS build shortens it to, as the 0x00BBGGRR
/// number Windows takes.
fn colorref(hex: &str) -> Option<u32> {
    let digits = hex.strip_prefix('#')?;
    let rgb = match digits.len() {
        3 => u32::from_str_radix(&digits.chars().flat_map(|c| [c, c]).collect::<String>(), 16),
        6 => u32::from_str_radix(digits, 16),
        _ => return None,
    }
    .ok()?;
    Some((rgb & 0xff) << 16 | (rgb & 0xff00) | rgb >> 16)
}

/// Puts the main window's title bar in the app's theme. `theme` is None when
/// the app follows Windows: the webview then reports Windows' own theme again,
/// which a pinned one hides from it. `caption` is the top bar's colour.
#[tauri::command]
pub fn window_theme(app: AppHandle, theme: Option<String>, caption: String) -> Result<(), String> {
    let Some(main) = app.get_webview_window("main") else { return Ok(()) };
    main.set_theme(theme.as_deref().and_then(parse_theme)).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    if let Some(color) = colorref(&caption) {
        use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CAPTION_COLOR};
        let hwnd = main.hwnd().map_err(|e| e.to_string())?;
        // Windows 10 has no caption colour and answers with an error; the theme above still holds.
        let _ = unsafe {
            DwmSetWindowAttribute(hwnd, DWMWA_CAPTION_COLOR, &color as *const u32 as *const _, size_of::<u32>() as u32)
        };
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saved_theme_follows_the_settings() {
        assert_eq!(saved_theme(None), Some(Theme::Dark));
        assert_eq!(saved_theme(Some(r#"{"theme":"light"}"#)), Some(Theme::Light));
        assert_eq!(saved_theme(Some(r#"{"theme":"light","followSystemTheme":false}"#)), Some(Theme::Light));
        assert_eq!(saved_theme(Some(r#"{"theme":"light","followSystemTheme":true}"#)), None);
        assert_eq!(saved_theme(Some("not json")), Some(Theme::Dark));
    }

    #[test]
    fn colorref_swaps_red_and_blue() {
        assert_eq!(colorref("#112233"), Some(0x0033_2211));
        assert_eq!(colorref("#123"), Some(0x0033_2211));
        assert_eq!(colorref("#12345"), None);
        assert_eq!(colorref(""), None);
    }
}
