//! Commands invoked by the SAKURA site (granted only to its origin, see capabilities/).

use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt as _;

use crate::links::{is_allowed_external, AuthLink};
use crate::shell::{self, PendingAuth, MAIN};
#[cfg(desktop)]
use crate::shell::TrayAutostart;
#[cfg(desktop)]
use tauri_plugin_autostart::ManagerExt as _;

/// Sign-in result received before the page could listen (cold start); cleared once read.
#[tauri::command]
pub fn take_pending_auth(state: State<'_, PendingAuth>) -> Option<AuthLink> {
  state.0.lock().unwrap().take()
}

/// Opens an `https:` URL in the system browser (OAuth, release page).
#[tauri::command]
pub fn open_external(app: AppHandle, url: String) -> Result<(), String> {
  if !is_allowed_external(&url) {
    return Err("URL refusée".into());
  }
  app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[cfg(desktop)]
#[tauri::command]
pub fn get_autostart(app: AppHandle) -> bool {
  app.autolaunch().is_enabled().unwrap_or(false)
}

#[cfg(desktop)]
#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
  let mgr = app.autolaunch();
  if enabled { mgr.enable() } else { mgr.disable() }.map_err(|e| e.to_string())?;
  if let Some(item) = app.try_state::<TrayAutostart>() {
    let _ = item.0.set_checked(enabled);
  }
  Ok(())
}

#[tauri::command]
pub fn app_version(app: AppHandle) -> String {
  app.package_info().version.to_string()
}

/// Offline page « Réessayer »: load the site if it answers now.
#[tauri::command]
pub async fn retry_connection(app: AppHandle) -> bool {
  if !shell::site_reachable().await {
    return false;
  }
  if let Some(w) = app.get_webview_window(MAIN) {
    let _ = w.navigate(shell::site_url());
  }
  true
}

#[cfg(desktop)]
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<crate::update::UpdateInfo>, String> {
  crate::update::try_check(&app).await
}

/// Downloads, installs and restarts (Windows, AppImage).
#[cfg(desktop)]
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
  crate::update::install(&app).await
}

/// Discord activity while watching; `None` clears it.
#[cfg(desktop)]
#[tauri::command]
pub fn set_presence(state: State<'_, crate::presence::Presence>, activity: Option<crate::presence::PresencePayload>) {
  state.set(activity);
}

/// Mobile: same Discord activity as on PC, sent through the Social SDK once the account is linked.
#[cfg(mobile)]
#[tauri::command]
pub fn set_presence(state: State<'_, crate::discord_mobile::DiscordMobile>, activity: Option<crate::presence_model::PresencePayload>) {
  state.set(activity);
}

/// Mobile: opens Discord's « Authorize SAKURA » screen to link the account (Settings › Application).
#[cfg(mobile)]
#[tauri::command]
pub fn discord_link(state: State<'_, crate::discord_mobile::DiscordMobile>) -> Result<(), String> {
  state.link()
}

/// Mode TV: Discord's authorization page as a URL for a QR code (no Discord app nor browser on a TV).
#[cfg(mobile)]
#[tauri::command]
pub fn discord_link_qr(state: State<'_, crate::discord_mobile::DiscordMobile>, redirect_uri: String, relay: String) -> Result<String, String> {
  state.link_qr(redirect_uri, relay)
}

/// Mode TV: the authorization code the phone got, relayed by the site.
#[cfg(mobile)]
#[tauri::command]
pub fn discord_link_code(state: State<'_, crate::discord_mobile::DiscordMobile>, code: String) -> Result<(), String> {
  state.link_code(code)
}

#[cfg(mobile)]
#[tauri::command]
pub fn discord_unlink(state: State<'_, crate::discord_mobile::DiscordMobile>) {
  state.unlink();
}

#[cfg(mobile)]
#[tauri::command]
pub fn discord_status(state: State<'_, crate::discord_mobile::DiscordMobile>) -> crate::discord_mobile::DiscordStatus {
  state.status()
}

/// Anime + languages to watch for new episodes (from « Ma liste » and the settings).
#[cfg(desktop)]
#[tauri::command]
pub fn set_notify_targets(app: AppHandle, state: State<'_, crate::notify::NotifyState>, targets: crate::notify::Targets) {
  state.set(&app, targets);
}

/// Discord connection state, shown in Settings › Application.
#[cfg(desktop)]
#[tauri::command]
pub fn presence_status(state: State<'_, crate::presence::Presence>) -> crate::presence::PresenceStatus {
  state.status()
}
