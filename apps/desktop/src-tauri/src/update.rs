//! Updates, fetched from the user's own instance.
//!
//! The updater's endpoint is not baked into the app: one build is shipped to
//! everyone and each person runs their own server. The page hands over the
//! API base it already talks to, and the manifest is asked of that server —
//! which mirrors the published release in its image, exactly as it serves the
//! agent binaries. Nothing is fetched from GitHub on the user's machine.
//!
//! What is installed is checked against the public key in tauri.conf.json,
//! whatever server it came from: a compromised or impersonated instance can
//! withhold an update, not substitute one.

use serde::Serialize;
use tauri::{AppHandle, Url};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Debug, Serialize)]
pub struct UpdateInfo {
    pub version: String,
    pub current_version: String,
    pub notes: Option<String>,
}

async fn find(app: &AppHandle, api_base: &str) -> Result<Option<Update>, String> {
    let endpoint = Url::parse(&format!("{}/desktop/update", api_base.trim_end_matches('/')))
        .map_err(|e| e.to_string())?;
    app.updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())
}

/// What the instance offers, if newer than this app. None when up to date,
/// or when the instance has no app to offer.
#[tauri::command]
pub async fn app_check_update(app: AppHandle, api_base: String) -> Result<Option<UpdateInfo>, String> {
    Ok(find(&app, &api_base).await?.map(|u| UpdateInfo {
        version: u.version.clone(),
        current_version: u.current_version.clone(),
        notes: u.body.clone(),
    }))
}

/// Downloads, verifies, installs and restarts. Asked again rather than kept
/// from the check: the instance may have moved on in between.
#[tauri::command]
pub async fn app_install_update(app: AppHandle, api_base: String) -> Result<(), String> {
    let Some(update) = find(&app, &api_base).await? else {
        return Err("no_update".to_string());
    };
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| e.to_string())?;
    app.restart()
}
