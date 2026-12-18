//! Minimal hand-written PDF 1.4 writer (Helvetica, text lines, multi-page, correct xref).
//! No external dependencies; output opens in Chromium/Firefox/Acrobat viewers.

use std::fmt::Write as _;

const PAGE_W: f32 = 595.0;
const PAGE_H: f32 = 842.0;
const MARGIN: f32 = 50.0;
const WRAP_CHARS: usize = 96;

/// A styled line of text.
#[derive(Debug, Clone)]
pub struct Line {
    pub text: String,
    pub size: f32,
    pub bold: bool,
}

impl Line {
    #[must_use]
    pub fn new(text: impl Into<String>, size: f32, bold: bool) -> Self {
        Self {
            text: text.into(),
            size,
            bold,
        }
    }
}

/// Escape a string for a PDF literal; non-ASCII-printable chars become `?`.
fn escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            '(' => out.push_str("\\("),
            ')' => out.push_str("\\)"),
            ' '..='~' => out.push(c),
            _ => out.push('?'),
        }
    }
    out
}

/// Hard-wrap long lines (hashes/signatures have no spaces).
fn wrap(line: &Line) -> Vec<Line> {
    let max = if line.size > 10.0 {
        WRAP_CHARS * 9 / (line.size as usize).max(1)
    } else {
        WRAP_CHARS
    };
    let chars: Vec<char> = line.text.chars().collect();
    if chars.len() <= max {
        return vec![line.clone()];
    }
    chars
        .chunks(max)
        .enumerate()
        .map(|(i, c)| {
            let prefix = if i == 0 { "" } else { "    " };
            Line::new(
                format!("{prefix}{}", c.iter().collect::<String>()),
                line.size,
                line.bold,
            )
        })
        .collect()
}

/// Lay lines out into page content streams.
fn paginate(lines: &[Line]) -> Vec<String> {
    let mut pages = Vec::new();
    let mut cur = String::new();
    let mut y = PAGE_H - MARGIN;
    for line in lines.iter().flat_map(wrap) {
        let lead = line.size * 1.45;
        if y - lead < MARGIN {
            pages.push(std::mem::take(&mut cur));
            y = PAGE_H - MARGIN;
        }
        y -= lead;
        let font = if line.bold { "F2" } else { "F1" };
        let _ = writeln!(
            cur,
            "BT /{font} {:.1} Tf 1 0 0 1 {MARGIN:.1} {y:.1} Tm ({}) Tj ET",
            line.size,
            escape(&line.text)
        );
    }
    if !cur.is_empty() || pages.is_empty() {
        pages.push(cur);
    }
    pages
}

/// Render lines into a complete PDF 1.4 document.
#[must_use]
pub fn render(title: &str, lines: &[Line]) -> Vec<u8> {
    let pages = paginate(lines);
    let n = pages.len();
    // Object ids: 1 catalog, 2 pages, 3 F1, 4 F2, 5 info, then (page, content) pairs.
    let page_id = |i: usize| 6 + 2 * i;
    let mut objs: Vec<String> = Vec::with_capacity(5 + 2 * n);
    objs.push("<< /Type /Catalog /Pages 2 0 R >>".into());
    let kids: Vec<String> = (0..n).map(|i| format!("{} 0 R", page_id(i))).collect();
    objs.push(format!(
        "<< /Type /Pages /Kids [{}] /Count {n} >>",
        kids.join(" ")
    ));
    objs.push(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>".into(),
    );
    objs.push(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
            .into(),
    );
    objs.push(format!(
        "<< /Title ({}) /Producer (CHAKADOLA chakadola-crypto PDF 1.4 writer) >>",
        escape(title)
    ));
    for (i, content) in pages.iter().enumerate() {
        objs.push(format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W} {PAGE_H}] \
             /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {} 0 R >>",
            page_id(i) + 1
        ));
        objs.push(format!(
            "<< /Length {} >>\nstream\n{content}endstream",
            content.len()
        ));
    }
    let mut out: Vec<u8> = b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n".to_vec();
    let mut offsets = Vec::with_capacity(objs.len());
    for (i, body) in objs.iter().enumerate() {
        offsets.push(out.len());
        out.extend_from_slice(format!("{} 0 obj\n{body}\nendobj\n", i + 1).as_bytes());
    }
    let xref_at = out.len();
    let mut xref = format!("xref\n0 {}\n0000000000 65535 f \n", objs.len() + 1);
    for off in offsets {
        let _ = writeln!(xref, "{off:010} 00000 n ");
    }
    let _ = write!(
        xref,
        "trailer\n<< /Size {} /Root 1 0 R /Info 5 0 R >>\nstartxref\n{xref_at}\n%%EOF\n",
        objs.len() + 1
    );
    out.extend_from_slice(xref.as_bytes());
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn xref_offsets_point_at_objects() {
        let lines: Vec<Line> = (0..150)
            .map(|i| Line::new(format!("line {i} (x)"), 9.0, i % 2 == 0))
            .collect();
        let pdf = render("t", &lines);
        let text = String::from_utf8_lossy(&pdf).to_string();
        assert!(text.starts_with("%PDF-1.4"));
        assert!(text.trim_end().ends_with("%%EOF"));
        assert!(text.contains("/Count 3"));
        let tail = &text[text.rfind("startxref\n").unwrap() + 10..];
        let start: usize = tail.lines().next().unwrap().parse().unwrap();
        assert!(pdf[start..].starts_with(b"xref"));
        let xref = String::from_utf8_lossy(&pdf[start..]).to_string();
        let off: usize = xref.lines().nth(4).unwrap()[..10].parse().unwrap();
        assert!(pdf[off..].starts_with(b"2 0 obj"));
        assert!(text.contains("line 1 \\(x\\)"));
    }
}
