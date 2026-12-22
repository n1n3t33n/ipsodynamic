use super::*;
use std::sync::mpsc;

const PORT: u16 = 47831;

fn head(lines: &[&str]) -> Head {
    let mut raw = vec!["POST /ipsodynamic/claude-code HTTP/1.1"];
    raw.extend_from_slice(lines);
    parse_head(&raw.join("\r\n")).expect("valid head")
}

fn good(extra: &[&str]) -> Head {
    let mut lines = vec!["Host: 127.0.0.1:47831", "X-Ipsodynamic-Token: t", "Content-Length: 2"];
    lines.extend_from_slice(extra);
    head(&lines)
}

#[test]
fn parse_head_reads_method_path_and_headers_case_insensitively() {
    let h = head(&["content-length: 12", "X-Thing:  v "]);
    assert_eq!(h.method, "POST");
    assert_eq!(h.header("Content-Length"), Some("12"));
    assert_eq!(h.header("x-thing"), Some("v"));
    assert_eq!(parse_head("garbage"), Err(400));
    assert_eq!(parse_head("POST / HTTP/1.1\r\nno-colon"), Err(400));
}

#[test]
fn check_request_accepts_a_well_formed_hook() {
    assert_eq!(check_request(&good(&[]), PORT, "t"), Ok(2));
    let localhost = head(&["Host: localhost:47831", "X-Ipsodynamic-Token: t", "Content-Length: 0"]);
    assert_eq!(check_request(&localhost, PORT, "t"), Ok(0));
}

#[test]
fn check_request_refuses_wrong_path_method_token_host_and_browsers() {
    let wrong_path = parse_head("POST /other HTTP/1.1\r\nHost: 127.0.0.1:47831").unwrap();
    assert_eq!(check_request(&wrong_path, PORT, "t"), Err(404));
    let get = parse_head("GET /ipsodynamic/claude-code HTTP/1.1\r\nHost: 127.0.0.1:47831").unwrap();
    assert_eq!(check_request(&get, PORT, "t"), Err(405));
    assert_eq!(check_request(&good(&[]), PORT, "other"), Err(403));
    let rebinding = head(&["Host: evil.example:47831", "X-Ipsodynamic-Token: t", "Content-Length: 2"]);
    assert_eq!(check_request(&rebinding, PORT, "t"), Err(403));
    assert_eq!(check_request(&good(&["Origin: https://evil.example"]), PORT, "t"), Err(403));
}

#[test]
fn check_request_bounds_the_body() {
    let missing = head(&["Host: 127.0.0.1:47831", "X-Ipsodynamic-Token: t"]);
    assert_eq!(check_request(&missing, PORT, "t"), Err(411));
    let huge = head(&["Host: 127.0.0.1:47831", "X-Ipsodynamic-Token: t", "Content-Length: 99999999999999999"]);
    assert_eq!(check_request(&huge, PORT, "t"), Err(413));
    let chunked = head(&["Host: 127.0.0.1:47831", "X-Ipsodynamic-Token: t", "Transfer-Encoding: chunked"]);
    assert_eq!(check_request(&chunked, PORT, "t"), Err(501));
}

fn raw_request(port: u16, request: String) -> String {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("connect");
    stream.set_read_timeout(Some(Duration::from_secs(10))).unwrap();
    stream.write_all(request.as_bytes()).expect("send");
    let mut response = String::new();
    let _ = stream.read_to_string(&mut response);
    response
}

fn post(port: u16, token: &str, body: &str) -> String {
    raw_request(
        port,
        format!(
            "POST {HOOK_PATH} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Type: application/json\r\n\
             {TOKEN_HEADER}: {token}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        ),
    )
}

fn start(token: &str) -> (u16, Arc<AtomicBool>, mpsc::Receiver<Value>) {
    let stop = Arc::new(AtomicBool::new(false));
    let (tx, rx) = mpsc::channel();
    let tx = std::sync::Mutex::new(tx);
    let handler: HookHandler = Arc::new(move |json| {
        let _ = tx.lock().unwrap().send(json);
    });
    let port = spawn(0, token.into(), stop.clone(), handler).expect("bind");
    (port, stop, rx)
}

#[test]
fn serves_hooks_end_to_end() {
    let (port, stop, rx) = start("secret");
    let ok = post(port, "secret", r#"{"session_id":"a","hook_event_name":"Stop"}"#);
    assert!(ok.starts_with("HTTP/1.1 204"), "{ok}");
    let received = rx.recv_timeout(Duration::from_secs(2)).expect("hook delivered");
    assert_eq!(received["hook_event_name"], "Stop");

    assert!(post(port, "wrong", "{}").starts_with("HTTP/1.1 403"));
    assert!(post(port, "secret", "not json").starts_with("HTTP/1.1 400"));
    assert!(rx.try_recv().is_err(), "rejected requests must not reach the handler");
    stop.store(true, Ordering::Relaxed);
}

#[test]
fn a_lying_unauthenticated_client_neither_crashes_nor_blocks_the_server() {
    let (port, stop, rx) = start("secret");
    // Huge Content-Length, wrong token, no body: refused at once, nothing drained or allocated.
    let huge = raw_request(
        port,
        format!("POST {HOOK_PATH} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n{TOKEN_HEADER}: x\r\nContent-Length: 18446744073709551615\r\n\r\n"),
    );
    assert!(huge.starts_with("HTTP/1.1 403"), "{huge}");

    // A silent client that never sends anything is cut off by the deadline...
    let _silent = TcpStream::connect(("127.0.0.1", port)).expect("connect");
    // ...and does not prevent a valid request from being served meanwhile.
    let ok = post(port, "secret", r#"{"session_id":"a","hook_event_name":"Stop"}"#);
    assert!(ok.starts_with("HTTP/1.1 204"), "{ok}");
    assert!(rx.recv_timeout(Duration::from_secs(2)).is_ok());
    stop.store(true, Ordering::Relaxed);
}
