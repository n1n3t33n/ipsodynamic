//! Loopback-only HTTP endpoint receiving Claude Code hook calls.
//! Deliberately tiny and strict: bounded head and body, socket timeouts, an overall
//! deadline, a connection cap, and no draining of rejected bodies. It answers with an
//! empty 204 and never makes decisions for Claude Code.

use super::installer::{HOOK_PATH, TOKEN_HEADER};
use super::token;
use serde_json::Value;
use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

pub const MAX_BODY_BYTES: usize = 1 << 20;
const MAX_HEAD_BYTES: usize = 16 * 1024;
const IO_TIMEOUT: Duration = Duration::from_secs(2);
const CONNECTION_DEADLINE: Duration = Duration::from_secs(3);
const MAX_CONNECTIONS: usize = 8;
const ACCEPT_POLL: Duration = Duration::from_millis(50);
const READ_CHUNK: usize = 8 * 1024;

pub type HookHandler = Arc<dyn Fn(Value) + Send + Sync>;

#[derive(Debug, PartialEq)]
pub struct Head {
    pub method: String,
    pub path: String,
    headers: Vec<(String, String)>,
}

impl Head {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.as_str())
    }
}

/// Parses the request line and headers (everything before the blank line).
pub fn parse_head(raw: &str) -> Result<Head, u16> {
    let mut lines = raw.split("\r\n");
    let mut parts = lines.next().ok_or(400u16)?.split(' ');
    let (method, path) = match (parts.next(), parts.next(), parts.next()) {
        (Some(m), Some(p), Some(v)) if v.starts_with("HTTP/1.") && !m.is_empty() => (m, p),
        _ => return Err(400),
    };
    let headers = lines
        .filter(|l| !l.is_empty())
        .map(|l| l.split_once(':').map(|(k, v)| (k.trim().to_owned(), v.trim().to_owned())).ok_or(400u16))
        .collect::<Result<Vec<_>, u16>>()?;
    Ok(Head { method: method.to_owned(), path: path.to_owned(), headers })
}

fn is_loopback_host(host: &str, port: u16) -> bool {
    host == format!("127.0.0.1:{port}") || host == format!("localhost:{port}")
}

/// Validates a parsed head; returns the body length to read, or the HTTP status to send.
/// Browser requests (Origin header) and foreign Host values are refused (DNS rebinding).
pub fn check_request(head: &Head, port: u16, expected_token: &str) -> Result<usize, u16> {
    if head.path.split('?').next() != Some(HOOK_PATH) {
        return Err(404);
    }
    if head.method != "POST" {
        return Err(405);
    }
    if head.header("Origin").is_some() || !head.header("Host").is_some_and(|h| is_loopback_host(h, port)) {
        return Err(403);
    }
    if !head.header(TOKEN_HEADER).is_some_and(|t| token::matches(expected_token, t)) {
        return Err(403);
    }
    if head.header("Transfer-Encoding").is_some() {
        return Err(501);
    }
    let length: usize = head.header("Content-Length").ok_or(411u16)?.parse().map_err(|_| 400u16)?;
    if length > MAX_BODY_BYTES {
        return Err(413);
    }
    Ok(length)
}

fn reason(status: u16) -> &'static str {
    match status {
        204 => "No Content",
        400 => "Bad Request",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        408 => "Request Timeout",
        411 => "Length Required",
        413 => "Payload Too Large",
        431 => "Request Header Fields Too Large",
        501 => "Not Implemented",
        _ => "Error",
    }
}

fn find_blank_line(buf: &[u8]) -> Option<usize> {
    buf.windows(4).position(|w| w == b"\r\n\r\n")
}

/// Reads until the end of the head; returns (head text, bytes already read past it).
fn read_head(stream: &mut TcpStream, deadline: Instant) -> Result<(String, Vec<u8>), u16> {
    let mut buf = Vec::new();
    let mut chunk = [0u8; READ_CHUNK];
    loop {
        if let Some(end) = find_blank_line(&buf) {
            let head = String::from_utf8(buf[..end].to_vec()).map_err(|_| 400u16)?;
            return Ok((head, buf[end + 4..].to_vec()));
        }
        if buf.len() > MAX_HEAD_BYTES {
            return Err(431);
        }
        if Instant::now() > deadline {
            return Err(408);
        }
        match stream.read(&mut chunk) {
            Ok(0) => return Err(400),
            Ok(n) => buf.extend_from_slice(&chunk[..n]),
            Err(_) => return Err(408),
        }
    }
}

fn read_body(stream: &mut TcpStream, mut body: Vec<u8>, length: usize, deadline: Instant) -> Result<Vec<u8>, u16> {
    if body.len() > length {
        return Err(400);
    }
    let mut chunk = [0u8; READ_CHUNK];
    while body.len() < length {
        if Instant::now() > deadline {
            return Err(408);
        }
        let want = (length - body.len()).min(READ_CHUNK);
        match stream.read(&mut chunk[..want]) {
            Ok(0) => return Err(400),
            Ok(n) => body.extend_from_slice(&chunk[..n]),
            Err(_) => return Err(408),
        }
    }
    Ok(body)
}

fn process(stream: &mut TcpStream, port: u16, token: &str, on_hook: &HookHandler) -> u16 {
    let deadline = Instant::now() + CONNECTION_DEADLINE;
    let parsed = read_head(stream, deadline).and_then(|(raw, rest)| {
        let head = parse_head(&raw)?;
        let length = check_request(&head, port, token)?;
        let body = read_body(stream, rest, length, deadline)?;
        serde_json::from_slice::<Value>(&body).map_err(|_| 400u16)
    });
    match parsed {
        Ok(json) => {
            on_hook(json);
            204
        }
        Err(status) => status,
    }
}

fn serve(mut stream: TcpStream, port: u16, token: &str, on_hook: &HookHandler) {
    let configured = stream
        .set_nonblocking(false)
        .and_then(|()| stream.set_read_timeout(Some(IO_TIMEOUT)))
        .and_then(|()| stream.set_write_timeout(Some(IO_TIMEOUT)));
    if configured.is_err() {
        return;
    }
    let status = process(&mut stream, port, token, on_hook);
    let response = format!("HTTP/1.1 {status} {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", reason(status));
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.shutdown(std::net::Shutdown::Both);
}

/// Binds `127.0.0.1:port` (0 = any free port) and serves until `stop` is set.
/// Returns the bound port.
pub fn spawn(port: u16, expected_token: String, stop: Arc<AtomicBool>, on_hook: HookHandler) -> Result<u16, String> {
    let listener = TcpListener::bind(("127.0.0.1", port)).map_err(|e| format!("cannot listen on 127.0.0.1:{port}: {e}"))?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let bound = listener.local_addr().map_err(|e| e.to_string())?.port();
    let token: Arc<str> = expected_token.into();
    let active = Arc::new(AtomicUsize::new(0));
    thread::spawn(move || {
        while !stop.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream, _)) => {
                    if active.fetch_add(1, Ordering::SeqCst) >= MAX_CONNECTIONS {
                        active.fetch_sub(1, Ordering::SeqCst);
                        continue; // dropping the stream closes it
                    }
                    let (token, on_hook, active) = (token.clone(), on_hook.clone(), active.clone());
                    thread::spawn(move || {
                        serve(stream, bound, &token, &on_hook);
                        active.fetch_sub(1, Ordering::SeqCst);
                    });
                }
                Err(e) if e.kind() == ErrorKind::WouldBlock => thread::sleep(ACCEPT_POLL),
                Err(e) => {
                    eprintln!("[agents] accept failed: {e}");
                    thread::sleep(ACCEPT_POLL);
                }
            }
        }
    });
    Ok(bound)
}

#[cfg(test)]
#[path = "server_tests.rs"]
mod tests;
