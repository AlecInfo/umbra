//! Single sign-on from the app, the way native apps are meant to do it
//! (RFC 8252): in the system browser, never in a page embedded here. The
//! browser is where people are already signed in to their identity server,
//! where their password manager lives, and the one place a sign-in page can be
//! trusted to be what its address bar says.
//!
//! The round trip:
//! 1. `sso_listen` opens a one-shot listener on 127.0.0.1 and returns its port.
//! 2. The page asks the instance to start a sign-in for that port, and gets
//!    the identity server's address and a sealed flow (PKCE verifier, state,
//!    nonce) it keeps in memory.
//! 3. `sso_wait` opens that address in the browser and waits. The identity
//!    server sends the browser back to the dashboard's callback — the only
//!    redirect URI the operator declares — which recognises an app sign-in by
//!    its state and forwards the answer here.
//! 4. The page hands the answer and the sealed flow to the instance, which
//!    checks them and returns a session token.
//!
//! The code that travels through the browser is worthless without the PKCE
//! verifier, which never leaves the app's memory.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

/// Long enough to type a password and a second factor, short enough that a
/// forgotten tab does not keep a port open all day.
const WAIT_LIMIT: Duration = Duration::from_secs(10 * 60);

struct Pending {
    port: u16,
    listener: Option<TcpListener>,
    cancelled: Arc<AtomicBool>,
}

/// One sign-in at a time: starting another cancels the previous one.
#[derive(Default)]
pub struct SsoState(Mutex<Option<Pending>>);

/// Opens the one-shot listener and returns its port.
#[tauri::command]
pub fn sso_listen(state: State<'_, SsoState>) -> Result<u16, String> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).map_err(|e| e.to_string())?;
    // Polled, so a cancel or the time limit can end the wait.
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();

    let mut slot = state.0.lock().map_err(|e| e.to_string())?;
    if let Some(previous) = slot.take() {
        previous.cancelled.store(true, Ordering::SeqCst);
    }
    *slot = Some(Pending { port, listener: Some(listener), cancelled: Arc::new(AtomicBool::new(false)) });
    Ok(port)
}

/// Opens `url` in the browser and waits for the identity server's answer.
/// Returns the callback's query string. Errors: `cancelled`, `timeout`,
/// `browser` (no browser could be opened), `not_listening`.
#[tauri::command]
pub async fn sso_wait(
    app: AppHandle,
    state: State<'_, SsoState>,
    port: u16,
    url: String,
) -> Result<String, String> {
    // Only ever a web address: this must not become a way to open files or
    // run programs through the system's URL handler.
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("invalid_url".into());
    }

    let (listener, cancelled) = {
        let mut slot = state.0.lock().map_err(|e| e.to_string())?;
        match slot.as_mut() {
            Some(p) if p.port == port => match p.listener.take() {
                Some(l) => (l, p.cancelled.clone()),
                None => return Err("not_listening".into()),
            },
            _ => return Err("not_listening".into()),
        }
    };

    open_in_browser(&url).map_err(|_| "browser".to_string())?;

    let result = tauri::async_runtime::spawn_blocking(move || accept_callback(listener, cancelled))
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(mut slot) = state.0.lock() {
        if slot.as_ref().is_some_and(|p| p.port == port) {
            *slot = None;
        }
    }

    // The person is in the browser: bring them back to where they started.
    if result.is_ok() {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }
    result
}

/// Gives up on the sign-in in progress (the person closed the tab, changed
/// their mind).
#[tauri::command]
pub fn sso_cancel(state: State<'_, SsoState>) {
    if let Ok(mut slot) = state.0.lock() {
        if let Some(pending) = slot.take() {
            pending.cancelled.store(true, Ordering::SeqCst);
        }
    }
}

fn accept_callback(listener: TcpListener, cancelled: Arc<AtomicBool>) -> Result<String, String> {
    let deadline = Instant::now() + WAIT_LIMIT;
    loop {
        if cancelled.load(Ordering::SeqCst) {
            return Err("cancelled".into());
        }
        if Instant::now() >= deadline {
            return Err("timeout".into());
        }
        match listener.accept() {
            // Anything else the browser asks for (a favicon) is turned away
            // and the wait goes on.
            Ok((stream, _)) => {
                if let Some(query) = serve(stream) {
                    return Ok(query);
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(100));
            }
            Err(e) => return Err(e.to_string()),
        }
    }
}

/// Answers one request. Returns the query string when it is the callback.
fn serve(mut stream: TcpStream) -> Option<String> {
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));

    let mut buf = Vec::with_capacity(2048);
    let mut chunk = [0u8; 1024];
    while !buf.windows(4).any(|w| w == b"\r\n\r\n") && buf.len() < 16 * 1024 {
        match stream.read(&mut chunk) {
            Ok(0) | Err(_) => break,
            Ok(n) => buf.extend_from_slice(&chunk[..n]),
        }
    }

    let head = String::from_utf8_lossy(&buf);
    let target = head
        .lines()
        .next()
        .and_then(|line| line.strip_prefix("GET "))
        .and_then(|rest| rest.split(' ').next())
        .unwrap_or("");

    let query = target
        .strip_prefix("/callback")
        .filter(|rest| rest.is_empty() || rest.starts_with('?'))
        .map(str::to_string);

    // The identity server's refusal comes back the same way, as ?error=…
    let page;
    let (status, body) = match &query {
        Some(q) => {
            let failed = q.contains("error=");
            page = RESULT_PAGE.replace("{STATE}", if failed { "fail" } else { "ok" });
            ("200 OK", page.as_str())
        }
        None => ("404 Not Found", ""),
    };
    let response = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\n\
         Cache-Control: no-store\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
    query
}

/// Shown in the browser tab once the answer has reached the app, in the
/// dashboard's look. Self-contained: no font, script or image is fetched (the
/// one inline script only picks the language). `{STATE}` is `ok` or `fail`.
const RESULT_PAGE: &str = r#"<!doctype html>
<html lang="fr" data-state="{STATE}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>UMBRA</title>
<style>
  :root { --bg:#0a0a0b; --surface:#111114; --border:rgba(255,255,255,.07); --text:#e8e8f0;
          --muted:rgba(232,232,240,.55); --accent:#4fffb0; --offline:#ff4f6b; color-scheme:dark; }
  @media (prefers-color-scheme: light) {
    :root { --bg:#f4f4f6; --surface:#fff; --border:rgba(0,0,0,.07); --text:#111114;
            --muted:rgba(17,17,20,.6); --accent:#00c47a; --offline:#e03050; color-scheme:light; }
  }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; padding:16px;
         background:var(--bg); color:var(--text);
         font:13px/1.6 "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  main { width:100%; max-width:360px; background:var(--surface); border:1px solid var(--border);
         border-radius:2px; padding:32px 28px; }
  .logo { font-weight:800; font-size:18px; letter-spacing:-.01em; margin-bottom:28px; }
  .logo span { color:var(--accent); }
  .mark { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; margin-bottom:16px;
          color:var(--accent); background:color-mix(in srgb, var(--accent) 12%, transparent); }
  [data-state="fail"] .mark { color:var(--offline); background:color-mix(in srgb, var(--offline) 12%, transparent); }
  h1 { font-size:14px; font-weight:600; margin:0 0 6px; }
  p { margin:0; color:var(--muted); font-size:12px; }
  [data-state="ok"] .fail, [data-state="fail"] .ok, html:not([lang="fr"]) .fr, html[lang="fr"] .en { display:none; }
</style>
<script>if (!/^fr\b/i.test(navigator.language || "")) document.documentElement.lang = "en";</script>
</head>
<body><main>
  <div class="logo">UMBRA<span>.</span></div>
  <div class="mark">
    <svg class="ok" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
    <svg class="fail" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
  </div>
  <h1 class="ok fr">Connecté</h1><h1 class="ok en">Signed in</h1>
  <h1 class="fail fr">Connexion non aboutie</h1><h1 class="fail en">Not signed in</h1>
  <p class="ok fr">Tu peux fermer cet onglet et revenir dans l’app.</p>
  <p class="ok en">You can close this tab and go back to the app.</p>
  <p class="fail fr">L’app te dit pourquoi. Tu peux fermer cet onglet.</p>
  <p class="fail en">The app tells you why. You can close this tab.</p>
</main></body></html>"#;

/// The system's own way of opening a web address in the default browser.
fn open_in_browser(url: &str) -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    let mut cmd = {
        let mut c = Command::new("open");
        c.arg(url);
        c
    };
    #[cfg(target_os = "windows")]
    let mut cmd = {
        use std::os::windows::process::CommandExt;
        // Not `cmd /c start`: cmd would read the & between query parameters
        // as a command separator.
        let mut c = Command::new("rundll32");
        c.args(["url.dll,FileProtocolHandler", url]);
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        c
    };
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let mut cmd = {
        let mut c = Command::new("xdg-open");
        c.arg(url);
        // An AppImage points the loader at its own bundled libraries; a
        // browser started with them can fail to launch. Hand it the system's.
        if std::env::var_os("APPIMAGE").is_some() {
            for var in [
                "LD_LIBRARY_PATH", "LD_PRELOAD", "GTK_PATH", "GDK_PIXBUF_MODULE_FILE",
                "GIO_MODULE_DIR", "GIO_EXTRA_MODULES", "GST_PLUGIN_SYSTEM_PATH",
                "GST_PLUGIN_SYSTEM_PATH_1_0", "GST_PLUGIN_PATH", "PYTHONHOME",
                "PYTHONPATH", "PERLLIB", "QT_PLUGIN_PATH",
            ] {
                c.env_remove(var);
            }
        }
        c
    };

    let mut child = cmd.spawn()?;
    // Reaped in the background: the opener returns at once, the browser lives on.
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn get(port: u16, path: &str) -> String {
        let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
        write!(s, "GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
        let mut out = String::new();
        let _ = s.read_to_string(&mut out);
        out
    }

    #[test]
    fn hands_back_the_callback_query_and_ignores_the_rest() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        listener.set_nonblocking(true).unwrap();
        let port = listener.local_addr().unwrap().port();
        let waiting = std::thread::spawn(move || accept_callback(listener, Arc::new(AtomicBool::new(false))));

        assert!(get(port, "/favicon.ico").starts_with("HTTP/1.1 404"));
        assert!(get(port, "/callbackish").starts_with("HTTP/1.1 404"));
        let page = get(port, "/callback?code=abc&state=app.1.x");
        assert!(page.starts_with("HTTP/1.1 200") && page.contains("data-state=\"ok\""));

        assert_eq!(waiting.join().unwrap(), Ok("?code=abc&state=app.1.x".to_string()));
    }

    #[test]
    fn stops_waiting_when_cancelled() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        listener.set_nonblocking(true).unwrap();
        let flag = Arc::new(AtomicBool::new(false));
        let waiting = {
            let flag = flag.clone();
            std::thread::spawn(move || accept_callback(listener, flag))
        };
        flag.store(true, Ordering::SeqCst);
        assert_eq!(waiting.join().unwrap(), Err("cancelled".to_string()));
    }
}
