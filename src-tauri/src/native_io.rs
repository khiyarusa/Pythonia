// Pure helpers for the native export save command. No external crates so the
// safety-critical parsing/sanitizing/writing can be unit tested with plain
// `rustc --test`. Callers never panic on bad input: all failures are codes.

const MAX_EXPORT_BYTES: usize = 64 * 1024 * 1024;

/// Keeps only a safe basename (no path separators, no traversal, no control
/// characters) and a conservative length. Falls back to `pythonia-export.zip`.
pub fn sanitize_export_name(raw: &str) -> String {
    let base = raw
        .rsplit(|c| c == '/' || c == '\\')
        .next()
        .unwrap_or("")
        .trim();
    let cleaned: String = base
        .chars()
        .filter(|c| {
            c.is_ascii_alphanumeric()
                || matches!(c, '.' | '-' | '_' | ' ' | '(' | ')' | '+')
                || (!c.is_ascii() && !c.is_control())
        })
        .take(120)
        .collect();
    let trimmed = cleaned.trim_matches(|c| c == '.' || c == ' ');
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        "pythonia-export.zip".to_string()
    } else {
        trimmed.to_string()
    }
}

/// Strict base64 decoder (standard alphabet, padding optional, whitespace
/// ignored). Returns None on invalid input or oversized payload instead of
/// panicking.
pub fn decode_base64(input: &str) -> Option<Vec<u8>> {
    if input.len() > MAX_EXPORT_BYTES * 4 / 3 + 1024 {
        return None;
    }
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u32 = 0;
    for b in input.bytes() {
        if b == b'\n' || b == b'\r' || b == b' ' || b == b'\t' {
            continue;
        }
        if b == b'=' {
            break;
        }
        let v = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return None,
        } as u32;
        buf = (buf << 6) | v;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
            if out.len() > MAX_EXPORT_BYTES {
                return None;
            }
        }
    }
    if bits == 6 {
        return None;
    }
    Some(out)
}

/// Writes bytes atomically (temp file + rename) inside `dir`, creating the
/// directory if needed. Returns the final path or a short error code.
pub fn write_atomic(dir: &std::path::Path, name: &str, bytes: &[u8]) -> Result<std::path::PathBuf, &'static str> {
    if bytes.len() > MAX_EXPORT_BYTES {
        return Err("file_too_large");
    }
    std::fs::create_dir_all(dir).map_err(|_| "cannot_create_folder")?;
    let safe = sanitize_export_name(name);
    let target = dir.join(&safe);
    let tmp = dir.join(format!(".{}.part-{}", safe, std::process::id()));
    std::fs::write(&tmp, bytes).map_err(|_| "cannot_write_file")?;
    match std::fs::rename(&tmp, &target) {
        Ok(()) => Ok(target),
        Err(_) => {
            let _ = std::fs::remove_file(&tmp);
            Err("cannot_save_file")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_blocks_traversal_and_keeps_unicode() {
        assert_eq!(sanitize_export_name("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_export_name("C:\\Windows\\evil.exe"), "evil.exe");
        assert_eq!(sanitize_export_name(".."), "pythonia-export.zip");
        assert_eq!(sanitize_export_name("a\0b.zip"), "ab.zip");
        assert_eq!(sanitize_export_name("پروژه من.zip"), "پروژه من.zip");
        assert_eq!(sanitize_export_name("My App_1.0.zip"), "My App_1.0.zip");
    }

    #[test]
    fn base64_decodes_known_vectors_and_rejects_junk() {
        assert_eq!(decode_base64(""), Some(vec![]));
        assert_eq!(decode_base64("SGVsbG8="), Some(b"Hello".to_vec()));
        assert_eq!(decode_base64("SGVsbG8"), Some(b"Hello".to_vec()));
        assert_eq!(decode_base64("2LPZhNin2YU=\n"), Some("سلام".as_bytes().to_vec()));
        assert_eq!(decode_base64("!!!not-base64!!!"), None);
    }

    #[test]
    fn write_atomic_writes_and_overwrites_safely() {
        let dir = std::env::temp_dir().join(format!("pythonia-native-io-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let p = write_atomic(&dir, "../test.zip", b"first").unwrap();
        assert_eq!(p.file_name().unwrap().to_string_lossy(), "test.zip");
        assert_eq!(std::fs::read(&p).unwrap(), b"first");
        let p2 = write_atomic(&dir, "test.zip", b"second").unwrap();
        assert_eq!(std::fs::read(&p2).unwrap(), b"second");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
