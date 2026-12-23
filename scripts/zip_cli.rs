// Standalone CLI wrapper around the pure Rust zip core, used by the local/CI
// parity + benchmark script (scripts/bench-rust-core.ts). Protocol:
// stdin: u16 time, u16 date, u32 count, then per entry u32 pathLen, path bytes,
//        u32 dataLen, data bytes (all little-endian).
// stdout: raw ZIP bytes (STORE) identical to packages/core/src/export.ts createZip.
#[path = "rust/zip_core.rs"]
mod zip_core;

use std::io::{Read, Write};

fn read_u16(buf: &[u8], pos: &mut usize) -> Result<u16, String> {
    if *pos + 2 > buf.len() {
        return Err("truncated u16".into());
    }
    let v = u16::from_le_bytes([buf[*pos], buf[*pos + 1]]);
    *pos += 2;
    Ok(v)
}

fn read_u32(buf: &[u8], pos: &mut usize) -> Result<u32, String> {
    if *pos + 4 > buf.len() {
        return Err("truncated u32".into());
    }
    let v = u32::from_le_bytes([buf[*pos], buf[*pos + 1], buf[*pos + 2], buf[*pos + 3]]);
    *pos += 4;
    Ok(v)
}

fn main() {
    let mut input = Vec::new();
    if std::io::stdin().read_to_end(&mut input).is_err() {
        eprintln!("read_failed");
        std::process::exit(2);
    }
    let mut pos = 0usize;
    let time = read_u16(&input, &mut pos).unwrap_or(0);
    let date = read_u16(&input, &mut pos).unwrap_or(23585);
    let count = read_u32(&input, &mut pos).unwrap_or(0) as usize;
    let mut entries = Vec::with_capacity(count);
    for _ in 0..count {
        let plen = match read_u32(&input, &mut pos) {
            Ok(v) => v as usize,
            Err(e) => { eprintln!("{e}"); std::process::exit(2); }
        };
        if pos + plen > input.len() {
            eprintln!("truncated path");
            std::process::exit(2);
        }
        let path = String::from_utf8_lossy(&input[pos..pos + plen]).to_string();
        pos += plen;
        let dlen = match read_u32(&input, &mut pos) {
            Ok(v) => v as usize,
            Err(e) => { eprintln!("{e}"); std::process::exit(2); }
        };
        if pos + dlen > input.len() {
            eprintln!("truncated data");
            std::process::exit(2);
        }
        let data = input[pos..pos + dlen].to_vec();
        pos += dlen;
        entries.push(zip_core::ZipEntry { path, data });
    }
    match zip_core::zip_store(&entries, time, date) {
        Ok(zip) => {
            if std::io::stdout().write_all(&zip).is_err() {
                std::process::exit(3);
            }
        }
        Err(code) => {
            eprintln!("{code}");
            std::process::exit(1);
        }
    }
}
