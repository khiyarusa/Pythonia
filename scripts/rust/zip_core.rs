// Pure-Rust deterministic ZIP (STORE) core. It mirrors the TypeScript writer
// in `packages/core/src/export.ts` byte-for-byte so the Tauri desktop and
// Android apps can package large exports with the same output. No external
// crates: easy to unit test with plain `rustc --test`.

pub struct ZipEntry {
    pub path: String,
    pub data: Vec<u8>,
}

struct Prepared {
    name: Vec<u8>,
    crc: u32,
    len: u32,
    offset: u32,
}

fn crc32(data: &[u8]) -> u32 {
    let mut table = [0u32; 256];
    let mut n = 0usize;
    while n < 256 {
        let mut c = n as u32;
        let mut k = 0;
        while k < 8 {
            c = if c & 1 != 0 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 };
            k += 1;
        }
        table[n] = c;
        n += 1;
    }
    let mut crc: u32 = 0xffff_ffff;
    for &b in data {
        crc = table[((crc ^ b as u32) & 0xff) as usize] ^ (crc >> 8);
    }
    crc ^ 0xffff_ffff
}

fn js_cmp(a: &str, b: &str) -> std::cmp::Ordering {
    // JavaScript `<` compares UTF-16 code units; match that exactly.
    a.encode_utf16().cmp(b.encode_utf16())
}

fn clean_path(path: &str) -> String {
    path.replace('\\', "/").trim_start_matches('/').to_string()
}

fn push_u16(out: &mut Vec<u8>, v: u16) {
    out.extend_from_slice(&v.to_le_bytes());
}

fn push_u32(out: &mut Vec<u8>, v: u32) {
    out.extend_from_slice(&v.to_le_bytes());
}

/// Creates a deterministic STORE ZIP archive. `time`/`date` are DOS date-time
/// fields computed by the caller (same formula as the TS `dosDateTime`).
pub fn zip_store(entries: &[ZipEntry], time: u16, date: u16) -> Result<Vec<u8>, &'static str> {
    if entries.len() > 5000 {
        return Err("too_many_entries");
    }
    let mut total_input: usize = 0;
    for e in entries {
        total_input = total_input.saturating_add(e.data.len());
    }
    if total_input > 32 * 1024 * 1024 {
        return Err("project_too_large");
    }
    let mut sorted: Vec<&ZipEntry> = entries.iter().collect();
    sorted.sort_by(|a, b| js_cmp(&a.path, &b.path));

    let mut prepared: Vec<Prepared> = Vec::with_capacity(sorted.len());
    let mut zip: Vec<u8> = Vec::with_capacity(total_input + sorted.len() * 96 + 22);

    for entry in &sorted {
        if entry.path.len() > 4096 {
            return Err("path_too_long");
        }
        let clean = clean_path(&entry.path);
        if clean.contains('\0') {
            return Err("invalid_path");
        }
        let name = clean.into_bytes();
        if entry.data.len() > u32::MAX as usize || name.len() > u16::MAX as usize {
            return Err("entry_too_large");
        }
        let local_offset = zip.len() as u32;
        let crc = crc32(&entry.data);
        let data_len = entry.data.len() as u32;

        push_u32(&mut zip, 0x0403_4b50);
        push_u16(&mut zip, 20);
        push_u16(&mut zip, 0x0800);
        push_u16(&mut zip, 0);
        push_u16(&mut zip, time);
        push_u16(&mut zip, date);
        push_u32(&mut zip, crc);
        push_u32(&mut zip, data_len);
        push_u32(&mut zip, data_len);
        push_u16(&mut zip, name.len() as u16);
        push_u16(&mut zip, 0);
        zip.extend_from_slice(&name);
        zip.extend_from_slice(&entry.data);
        prepared.push(Prepared { name, crc, len: data_len, offset: local_offset });
    }

    let central_start = zip.len() as u32;
    for p in &prepared {
        push_u32(&mut zip, 0x0201_4b50);
        push_u16(&mut zip, 20);
        push_u16(&mut zip, 20);
        push_u16(&mut zip, 0x0800);
        push_u16(&mut zip, 0);
        push_u16(&mut zip, time);
        push_u16(&mut zip, date);
        push_u32(&mut zip, p.crc);
        push_u32(&mut zip, p.len);
        push_u32(&mut zip, p.len);
        push_u16(&mut zip, p.name.len() as u16);
        push_u16(&mut zip, 0);
        push_u16(&mut zip, 0);
        push_u16(&mut zip, 0);
        push_u16(&mut zip, 0);
        push_u32(&mut zip, 0);
        push_u32(&mut zip, p.offset);
        zip.extend_from_slice(&p.name);
    }
    let central_size = (zip.len() as u32) - central_start;

    push_u32(&mut zip, 0x0605_4b50);
    push_u16(&mut zip, 0);
    push_u16(&mut zip, 0);
    push_u16(&mut zip, prepared.len() as u16);
    push_u16(&mut zip, prepared.len() as u16);
    push_u32(&mut zip, central_size);
    push_u32(&mut zip, central_start);
    push_u16(&mut zip, 0);
    Ok(zip)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crc_matches_reference_vectors() {
        assert_eq!(crc32(b""), 0);
        assert_eq!(crc32(b"123456789"), 0xcbf4_3926);
    }

    #[test]
    fn zip_is_deterministic_and_unicode_safe() {
        let entries = vec![
            ZipEntry { path: "b.py".into(), data: b"print(2)\n".to_vec() },
            ZipEntry { path: "پوشه/سلام.txt".into(), data: "سلام".as_bytes().to_vec() },
            ZipEntry { path: "a.py".into(), data: b"print(1)\n".to_vec() },
        ];
        let a = zip_store(&entries, 0, 23585).unwrap();
        let b = zip_store(&entries, 0, 23585).unwrap();
        assert_eq!(a, b);
        assert_eq!(&a[0..4], &[0x50, 0x4b, 0x03, 0x04]);
        assert_eq!(&a[a.len() - 22..a.len() - 18], &[0x50, 0x4b, 0x05, 0x06]);
        let pos_a = a.windows(4).position(|w| w == b"a.py").unwrap();
        let pos_b = a.windows(4).position(|w| w == b"b.py").unwrap();
        assert!(pos_a < pos_b);
    }

    #[test]
    fn rejects_bad_inputs_without_panicking() {
        let too_many: Vec<ZipEntry> = (0..5001)
            .map(|i| ZipEntry { path: format!("f{i}.py"), data: vec![] })
            .collect();
        assert_eq!(zip_store(&too_many, 0, 23585).err(), Some("too_many_entries"));
        let bad = vec![ZipEntry { path: "a\0b.py".into(), data: vec![1] }];
        assert_eq!(zip_store(&bad, 0, 23585).err(), Some("invalid_path"));
    }

    #[test]
    fn large_archive_latency_is_low() {
        let data = vec![b'x'; 5 * 1024 * 1024];
        let entries = vec![ZipEntry { path: "big.py".into(), data }];
        let t = std::time::Instant::now();
        let out = zip_store(&entries, 0, 23585).unwrap();
        let ms = t.elapsed().as_secs_f64() * 1000.0;
        assert!(out.len() > 5 * 1024 * 1024);
        assert!(ms < 250.0, "rust zip too slow: {ms}ms");
    }
}
