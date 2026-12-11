use crate::sprite::data;

/// The signature on every share image.
pub const CREDIT: &str = "built by João · @jonaspauleta";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Format {
    /// 1200 by 630, for link previews.
    Card,
    /// 1080 by 1920, for stories.
    Story,
}

/// What a share image says.
#[derive(Debug, Clone)]
pub struct ShareText {
    pub name: String,
    pub flags: [String; 3],
    pub verdict: String,
    pub site: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ink {
    Name,
    Flag,
    Verdict,
    Credit,
}

/// One row of text with its top left corner at (x, y), each font pixel a `scale` by `scale` square.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextLine {
    pub text: String,
    pub x: usize,
    pub y: usize,
    pub scale: usize,
    pub ink: Ink,
}

/// Where everything goes on one share image.
#[derive(Debug, Clone)]
pub struct Layout {
    pub width: usize,
    pub height: usize,
    /// The sprite's top left corner and its whole-number scale.
    pub sprite: (usize, usize, usize),
    pub lines: Vec<TextLine>,
}

struct Spec {
    width: usize,
    height: usize,
    margin: usize,
    sprite: (usize, usize, usize),
    /// The text column's left edge and its first row.
    column: (usize, usize),
    name_scale: usize,
    flag_scale: usize,
    verdict_scale: usize,
    credit_scale: usize,
}

const CARD: Spec = Spec {
    width: 1200,
    height: 630,
    margin: 48,
    sprite: (48, 59, 16),
    column: (608, 64),
    name_scale: 4,
    flag_scale: 2,
    verdict_scale: 3,
    credit_scale: 2,
};

const STORY: Spec = Spec {
    width: 1080,
    height: 1920,
    margin: 72,
    sprite: (156, 144, 24),
    column: (72, 1008),
    name_scale: 6,
    flag_scale: 3,
    verdict_scale: 4,
    credit_scale: 3,
};

/// Lays out `text` for `format`: the name, the flags and the verdict down the text column, each wrapped at word
/// boundaries to fit, and the credit with the site address along the bottom.
pub fn layout(format: Format, text: &ShareText) -> Layout {
    let spec = match format {
        Format::Card => &CARD,
        Format::Story => &STORY,
    };
    let (left, top) = spec.column;
    let column_width = spec.width - spec.margin - left;
    let mut lines = Vec::new();
    let mut y = top;

    let mut block = |text: &str, scale: usize, ink: Ink, y: &mut usize| {
        for row in wrap(text, column_width, scale) {
            lines.push(TextLine {
                text: row,
                x: left,
                y: *y,
                scale,
                ink,
            });
            *y += row_height(scale);
        }
    };
    block(&text.name, spec.name_scale, Ink::Name, &mut y);
    y += row_height(spec.name_scale);
    for flag in &text.flags {
        block(flag, spec.flag_scale, Ink::Flag, &mut y);
    }
    y += row_height(spec.flag_scale);
    block(&text.verdict, spec.verdict_scale, Ink::Verdict, &mut y);

    let credit_y = spec.height - spec.margin - glyph_height(spec.credit_scale) - row_height(spec.credit_scale);
    for (n, row) in [CREDIT, &text.site].into_iter().enumerate() {
        lines.push(TextLine {
            text: row.to_owned(),
            x: left,
            y: credit_y + n * row_height(spec.credit_scale),
            scale: spec.credit_scale,
            ink: Ink::Credit,
        });
    }

    Layout {
        width: spec.width,
        height: spec.height,
        sprite: spec.sprite,
        lines,
    }
}

/// The address to print for `app_url`: no scheme and no trailing slash.
pub fn site_address(app_url: &str) -> String {
    let address = app_url
        .strip_prefix("https://")
        .or_else(|| app_url.strip_prefix("http://"))
        .unwrap_or(app_url);

    address.trim_end_matches('/').to_owned()
}

/// `text` split into rows of whole words that fit `width` pixels at `scale`. A word too long for a row gets one
/// to itself.
fn wrap(text: &str, width: usize, scale: usize) -> Vec<String> {
    let font = &data().font;
    let fits = (width / scale + font.spacing) / (font.width + font.spacing);
    let mut rows: Vec<String> = Vec::new();

    for word in text.split_whitespace() {
        match rows.last_mut() {
            Some(row) if row.chars().count() + 1 + word.chars().count() <= fits => {
                row.push(' ');
                row.push_str(word);
            }
            _ => rows.push(word.to_owned()),
        }
    }

    rows
}

fn glyph_height(scale: usize) -> usize {
    data().font.height * scale
}

/// A glyph's height plus three font pixels of leading.
fn row_height(scale: usize) -> usize {
    glyph_height(scale) + 3 * scale
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sprite::{has_glyph, text_bitmap};

    fn text() -> ShareText {
        ShareText {
            name: "THE VANISHING WHATABOUTER".to_owned(),
            flags: [
                "\"That never happened\"".to_owned(),
                "Always busy".to_owned(),
                "Closure coffee".to_owned(),
            ],
            verdict: "I beat THE VANISHING WHATABOUTER in 1:05. Then I beat me. Then I put the phone down.".to_owned(),
            site: "donttextthem.lol".to_owned(),
        }
    }

    #[test]
    fn the_credit_and_the_site_sit_along_the_bottom() {
        for format in [Format::Card, Format::Story] {
            let layout = layout(format, &text());
            let credit: Vec<&TextLine> = layout.lines.iter().filter(|line| line.ink == Ink::Credit).collect();

            assert_eq!(
                credit.iter().map(|line| line.text.as_str()).collect::<Vec<_>>(),
                [CREDIT, "donttextthem.lol"]
            );
            assert!(credit[1].y > credit[0].y);
            for line in layout.lines.iter().filter(|line| line.ink != Ink::Credit) {
                assert!(
                    line.y + glyph_height(line.scale) < credit[0].y,
                    "{format:?}: {line:?} runs into the credit"
                );
            }
        }
    }

    #[test]
    fn the_credit_has_a_glyph_for_every_character() {
        assert!(CREDIT.chars().all(has_glyph));
    }

    #[test]
    fn every_line_fits_inside_the_image() {
        for format in [Format::Card, Format::Story] {
            let layout = layout(format, &text());
            for line in &layout.lines {
                let right = line.x + text_bitmap(&line.text).width * line.scale;
                let bottom = line.y + data().font.height * line.scale;

                assert!(right <= layout.width && bottom <= layout.height, "{format:?}: {line:?}");
            }
        }
    }

    #[test]
    fn long_text_wraps_at_word_boundaries() {
        let rows = wrap("one two three four", 6 * 9 - 1, 1);

        assert_eq!(rows, ["one two", "three", "four"]);
    }

    #[test]
    fn the_site_address_drops_the_scheme_and_trailing_slash() {
        assert_eq!(site_address("https://donttextthem.lol/"), "donttextthem.lol");
        assert_eq!(site_address("http://localhost:8787"), "localhost:8787");
    }
}
