//! Drives the `tailscale` CLI already installed on the machine.
//!
//! UMBRA does not implement a data plane: Headscale and Tailscale are the VPN.
//! What this client adds is that the user never has to open a terminal to use
//! it — the commands the dashboard used to hand out as copy-paste are run here
//! instead.
//!
//! How much privilege that takes depends on the system:
//! - Linux: tailscaled only obeys root and its "operator". The first join goes
//!   through `pkexec` (the desktop's own authentication dialog, the app never
//!   holds a password) and names the current user operator, so switching or
//!   cutting later needs no prompt at all.
//! - macOS and Windows: the Tailscale app runs the daemon for the logged-in
//!   user, and the CLI talks to it directly.
//!
//! Errors the interface has to word itself come back as stable codes
//! (`denied`, `no_pkexec`); anything else is tailscale's own message.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::{Command, Output};

#[derive(Debug, Serialize)]
pub struct TailscaleStatus {
    /// False when the binary is missing: the UI offers install instructions
    /// rather than failing with a command-not-found.
    pub installed: bool,
    pub running: bool,
    /// This machine's Tailscale IP, once it has joined.
    pub ip: Option<String>,
    /// IP of the exit node currently in use, if any.
    pub exit_node: Option<String>,
    pub backend_state: Option<String>,
}

impl TailscaleStatus {
    fn absent(installed: bool) -> Self {
        TailscaleStatus { installed, running: false, ip: None, exit_node: None, backend_state: None }
    }
}

#[derive(Debug, Deserialize)]
struct RawStatus {
    #[serde(rename = "BackendState")]
    backend_state: Option<String>,
    #[serde(rename = "Self")]
    self_node: Option<RawPeer>,
    #[serde(rename = "ExitNodeStatus")]
    exit_node_status: Option<RawPeer>,
}

#[derive(Debug, Deserialize)]
struct RawPeer {
    #[serde(rename = "TailscaleIPs")]
    ips: Option<Vec<String>>,
}

/*
| Where the CLI lives. An app started from the desktop does not get the
| shell's PATH (on macOS it is reduced to /usr/bin:/bin), so the usual install
| locations are tried before falling back to a PATH lookup.
*/
fn tailscale_bin() -> PathBuf {
    #[cfg(target_os = "macos")]
    let candidates: Vec<PathBuf> = vec![
        "/Applications/Tailscale.app/Contents/MacOS/Tailscale".into(),
        "/opt/homebrew/bin/tailscale".into(),
        "/usr/local/bin/tailscale".into(),
    ];
    #[cfg(target_os = "windows")]
    let candidates: Vec<PathBuf> = std::env::var_os("ProgramFiles")
        .map(|p| vec![PathBuf::from(p).join("Tailscale").join("tailscale.exe")])
        .unwrap_or_default();
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let candidates: Vec<PathBuf> = vec!["/usr/bin/tailscale".into(), "/usr/sbin/tailscale".into()];

    candidates
        .into_iter()
        .find(|p| p.is_file())
        .unwrap_or_else(|| PathBuf::from("tailscale"))
}

fn command(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    // Without this every status poll flashes a console window on Windows.
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

fn first_v4(peer: &Option<RawPeer>) -> Option<String> {
    peer.as_ref()?.ips.as_ref()?.iter().find(|ip| ip.contains('.')).cloned()
}

/// Reads local state. Never needs privileges, so it is safe to poll.
#[tauri::command]
pub fn tailscale_status() -> TailscaleStatus {
    let Ok(output) = command(tailscale_bin()).args(["status", "--json"]).output() else {
        return TailscaleStatus::absent(false);
    };
    // `status --json` prints a document even when logged out or stopped; no
    // document at all means the daemon is not answering.
    let Ok(raw) = serde_json::from_slice::<RawStatus>(&output.stdout) else {
        return TailscaleStatus::absent(true);
    };

    TailscaleStatus {
        installed: true,
        running: raw.backend_state.as_deref() == Some("Running"),
        ip: first_v4(&raw.self_node),
        exit_node: first_v4(&raw.exit_node_status),
        backend_state: raw.backend_state,
    }
}

fn result_of(output: Output) -> Result<String, String> {
    if output.status.success() {
        return Ok(String::from_utf8_lossy(&output.stdout).trim().to_string());
    }
    let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Err(if err.is_empty() { "tailscale_failed".to_string() } else { err })
}

/// Runs the CLI as the current user.
fn run(args: &[String]) -> Result<String, String> {
    let output = command(tailscale_bin()).args(args).output().map_err(|e| e.to_string())?;
    result_of(output)
}

/// Linux only: through the desktop's authentication dialog.
#[cfg(target_os = "linux")]
fn run_as_root(args: &[String]) -> Result<String, String> {
    let output = command("pkexec")
        .arg(tailscale_bin())
        .args(args)
        .output()
        .map_err(|_| "no_pkexec".to_string())?;
    // 126: the dialog was dismissed. 127: not authorised.
    match output.status.code() {
        Some(126) | Some(127) => Err("denied".to_string()),
        _ => result_of(output),
    }
}

/// Tries as the user first, and asks for root only when tailscaled refuses.
/// After a join from this app the user is operator, so on Linux too the
/// prompt is a first-time thing.
fn run_changing_state(args: &[String]) -> Result<String, String> {
    match run(args) {
        Ok(out) => Ok(out),
        #[cfg(target_os = "linux")]
        Err(e) if is_access_denied(&e) => {
            // A machine that joined outside the app (by hand, or from an older
            // version) has no operator yet: become it now, so this prompt is
            // the last one.
            let mut args = args.to_vec();
            args.extend(operator_arg());
            run_as_root(&args)
        }
        Err(e) => Err(e),
    }
}

/// `--operator=<current user>`, unless there is no such user or it is root.
#[cfg(target_os = "linux")]
fn operator_arg() -> Option<String> {
    let user = std::env::var("USER").ok()?;
    (!user.is_empty() && user != "root").then(|| format!("--operator={user}"))
}

#[cfg(target_os = "linux")]
fn is_access_denied(stderr: &str) -> bool {
    let s = stderr.to_lowercase();
    s.contains("access denied") || s.contains("permission denied") || s.contains("must be root")
}

/// First connection: joins the mesh with a pre-auth key and selects the exit
/// node in one step — the same command the dashboard hands out.
#[tauri::command]
pub fn tailscale_join(
    login_server: String,
    auth_key: String,
    exit_node: String,
) -> Result<String, String> {
    #[allow(unused_mut)]
    let mut args = vec![
        "up".to_string(),
        format!("--login-server={login_server}"),
        format!("--authkey={auth_key}"),
        format!("--exit-node={exit_node}"),
        // Keep the local network local; see connect_controller.ts.
        "--exit-node-allow-lan-access".to_string(),
        "--accept-routes".to_string(),
        "--accept-dns=false".to_string(),
        "--reset".to_string(),
    ];

    #[cfg(target_os = "linux")]
    {
        // Joining is root's business on Linux, so ask straight away rather
        // than fail first. Naming the user operator is what lets every later
        // switch or cut run without a prompt.
        args.extend(operator_arg());
        run_as_root(&args)
    }
    #[cfg(not(target_os = "linux"))]
    run(&args)
}

/// Already joined: switching exit node does not need a key.
#[tauri::command]
pub fn tailscale_set_exit_node(exit_node: String) -> Result<String, String> {
    run_changing_state(&[
        "set".to_string(),
        format!("--exit-node={exit_node}"),
        "--exit-node-allow-lan-access".to_string(),
    ])
}

/// Stops routing through an exit node without leaving the mesh.
#[tauri::command]
pub fn tailscale_clear_exit_node() -> Result<String, String> {
    run_changing_state(&["set".to_string(), "--exit-node=".to_string()])
}
