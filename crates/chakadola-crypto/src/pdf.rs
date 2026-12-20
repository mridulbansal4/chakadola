//! Minimal hand-written PDF 1.4 writer (Helvetica + Courier monospace, multi-page, correct xref).
//! No external dependencies; output opens in Chromium/Firefox/Acrobat viewers.

use std::fmt::Write as _;

const PAGE_W: f32 = 595.0;
const PAGE_H: f32 = 842.0;
const MARGIN: f32 = 48.0;
const FOOTER_Y: f32 = 28.0;
const BODY_BOTTOM: f32 = 64.0;
const WRAP_CHARS: usize = 96;
const MONO_WRAP_CHARS: usize = 104;

/// A styled line of text (`mono` selects `/F3` Courier for hex digests & signatures).
#[derive(Debug, Clone)]
pub struct Line {
    pub text: String,
    pub size: f32,
    pub bold: bool,
    pub mono: bool,
}

impl Line {
    #[must_use]
    pub fn new(text: impl Into<String>, size: f32, bold: bool) -> Self {
        Self {
            text: text.into(),
            size,
            bold,
            mono: false,
        }
    }

    #[must_use]
    pub fn mono(text: impl Into<String>, size: f32) -> Self {
        Self {
            text: text.into(),
            size,
            bold: false,
            mono: true,
        }
    }
}

/// Escape a string for a PDF literal, normalising common Unicode punctuation to WinAnsi/ASCII.
fn escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for c in s.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            '(' => out.push_str("\\("),
            ')' => out.push_str("\\)"),
            '\u{2014}' | '\u{2013}' => out.push('-'),
            '\u{00B7}' | '\u{2022}' => out.push_str("- "),
            '\u{00A7}' => out.push_str("Sec. "),
            '\u{20B9}' => out.push_str("Rs. "),
            '\u{2018}' | '\u{2019}' => out.push('\''),
            '\u{201C}' | '\u{201D}' => out.push('"'),
            '\u{2192}' => out.push_str("->"),
            ' '..='~' => out.push(c),
            _ => out.push('?'),
        }
    }
    out
}

/// Word-boundary wrap prose lines; hard-chunk tokens exceeding `max` (such as 128-hex signatures).
fn wrap(line: &Line) -> Vec<Line> {
    if line.text.trim().is_empty() {
        return vec![Line {
            text: String::new(),
            ..line.clone()
        }];
    }
    let max = if line.mono {
        MONO_WRAP_CHARS
    } else if line.size > 10.0 {
        WRAP_CHARS * 9 / (line.size as usize).max(1)
    } else {
        WRAP_CHARS
    };
    if line.text.chars().count() <= max {
        return vec![line.clone()];
    }
    let leading_spaces: String = line.text.chars().take_while(|c| *c == ' ').collect();
    let cont_indent = if leading_spaces.is_empty() {
        "    ".to_string()
    } else {
        format!("{leading_spaces}  ")
    };
    let mut out: Vec<Line> = Vec::new();
    let mut current = String::new();
    for word in line.text.split_whitespace() {
        let prefix = if out.is_empty() {
            leading_spaces.as_str()
        } else {
            cont_indent.as_str()
        };
        if current.is_empty() {
            let word_chars: Vec<char> = word.chars().collect();
            let avail = max.saturating_sub(prefix.len()).max(16);
            if word_chars.len() <= avail {
                current = format!("{prefix}{word}");
            } else {
                for (ci, chunk) in word_chars.chunks(avail).enumerate() {
                    let p = if out.is_empty() && ci == 0 {
                        leading_spaces.as_str()
                    } else {
                        cont_indent.as_str()
                    };
                    let seg: String = chunk.iter().collect();
                    out.push(Line {
                        text: format!("{p}{seg}"),
                        ..line.clone()
                    });
                }
            }
        } else if current.chars().count() + 1 + word.chars().count() <= max {
            current.push(' ');
            current.push_str(word);
        } else {
            out.push(Line {
                text: std::mem::take(&mut current),
                ..line.clone()
            });
            let p = cont_indent.as_str();
            let word_chars: Vec<char> = word.chars().collect();
            let avail = max.saturating_sub(p.len()).max(16);
            if word_chars.len() <= avail {
                current = format!("{p}{word}");
            } else {
                for chunk in word_chars.chunks(avail) {
                    let seg: String = chunk.iter().collect();
                    out.push(Line {
                        text: format!("{p}{seg}"),
                        ..line.clone()
                    });
                }
            }
        }
    }
    if !current.is_empty() {
        out.push(Line {
            text: current,
            ..line.clone()
        });
    }
    out
}

/// Lay lines out into page content streams with a running page footer.
fn paginate(lines: &[Line], footer_prefix: &str) -> Vec<String> {
    let mut raw_pages = Vec::new();
    let mut cur = String::new();
    let mut y = PAGE_H - MARGIN;
    for line in lines.iter().flat_map(wrap) {
        if line.text.is_empty() {
            y -= line.size * 0.75;
            continue;
        }
        let lead = line.size * 1.42;
        if y - lead < BODY_BOTTOM {
            raw_pages.push(std::mem::take(&mut cur));
            y = PAGE_H - MARGIN;
        }
        y -= lead;
        let font = if line.mono {
            "F3"
        } else if line.bold {
            "F2"
        } else {
            "F1"
        };
        let _ = writeln!(
            cur,
            "BT /{font} {:.1} Tf 1 0 0 1 {MARGIN:.1} {y:.1} Tm ({}) Tj ET",
            line.size,
            escape(&line.text)
        );
    }
    if !cur.is_empty() || raw_pages.is_empty() {
        raw_pages.push(cur);
    }
    let total = raw_pages.len();
    raw_pages
        .into_iter()
        .enumerate()
        .map(|(idx, mut body)| {
            let suffix = format!("Page {} of {total}", idx + 1);
            let footer = if footer_prefix.is_empty() {
                suffix
            } else {
                // At /F3 6.8pt Courier (4.08pt/char), 120 chars = 489.6pt; 48 + 489.6 = 537.6pt <= 545pt.
                let max_prefix = 120usize.saturating_sub(suffix.len() + 3);
                let trimmed_prefix: String = footer_prefix.chars().take(max_prefix).collect();
                format!("{trimmed_prefix} | {suffix}")
            };
            let _ = writeln!(
                body,
                "BT /F3 6.8 Tf 1 0 0 1 {MARGIN:.1} {FOOTER_Y:.1} Tm ({}) Tj ET",
                escape(&footer)
            );
            body
        })
        .collect()
}

/// Render lines into a complete PDF 1.4 document.
#[must_use]
pub fn render(title: &str, lines: &[Line]) -> Vec<u8> {
    render_with_footer(title, lines, "")
}

/// Render lines into a complete PDF 1.4 document with an explicit page-footer prefix.
#[must_use]
pub fn render_with_footer(title: &str, lines: &[Line], footer_prefix: &str) -> Vec<u8> {
    let pages = paginate(lines, footer_prefix);
    let n = pages.len();
    // Object ids: 1 catalog, 2 pages, 3 F1, 4 F2, 5 F3 (Courier), 6 info, then (page, content) pairs.
    let page_id = |i: usize| 7 + 2 * i;
    let mut objs: Vec<String> = Vec::with_capacity(6 + 2 * n);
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
    objs.push(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>".into(),
    );
    objs.push(format!(
        "<< /Title ({}) /Producer (CHAKADOLA chakadola-crypto PDF 1.4 writer) >>",
        escape(title)
    ));
    for (i, content) in pages.iter().enumerate() {
        objs.push(format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W} {PAGE_H}] \
             /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents {} 0 R >>",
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
        "trailer\n<< /Size {} /Root 1 0 R /Info 6 0 R >>\nstartxref\n{xref_at}\n%%EOF\n",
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
