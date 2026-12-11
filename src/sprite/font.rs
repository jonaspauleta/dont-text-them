use super::data::{Rows, data, pixel_index};

/// One line of text in the pixel font.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextBitmap {
    pub width: usize,
    pub height: usize,
    /// 1 where the text has ink, row by row from the top left.
    pub pixels: Vec<u8>,
}

/// One line of text in the pixel font, as `textBitmap` in `resources/js/sprite/font.ts` draws it: letters a to z
/// draw as A to Z, and any other character without a glyph draws as the fallback glyph.
pub fn text_bitmap(text: &str) -> TextBitmap {
    let font = &data().font;
    let glyphs: Vec<&Rows> = text.chars().map(glyph_for).collect();
    let advance = font.width + font.spacing;
    let width = (glyphs.len() * advance).saturating_sub(font.spacing);
    let mut pixels = vec![0; width * font.height];

    for (n, rows) in glyphs.iter().enumerate() {
        for (y, row) in rows.iter().enumerate() {
            for (x, character) in row.chars().enumerate() {
                pixels[y * width + n * advance + x] = pixel_index(character);
            }
        }
    }

    TextBitmap {
        width,
        height: font.height,
        pixels,
    }
}

/// Whether `character` has a glyph of its own, rather than the fallback.
pub fn has_glyph(character: char) -> bool {
    data().font.glyphs.contains_key(&character.to_ascii_uppercase())
}

fn glyph_for(character: char) -> &'static Rows {
    let font = &data().font;

    font.glyphs
        .get(&character.to_ascii_uppercase())
        .unwrap_or_else(|| &font.glyphs[&font.fallback])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn glyphs_sit_side_by_side_with_one_blank_column() {
        let bitmap = text_bitmap("LV. 27");
        let bottom: String = bitmap.pixels[6 * bitmap.width..]
            .iter()
            .map(|ink| if *ink == 1 { '1' } else { '.' })
            .collect();

        assert_eq!(bitmap.width, 6 * 6 - 1);
        assert_eq!(bottom, ["11111", "..1..", ".11..", ".....", "11111", ".1..."].join("."));
    }

    #[test]
    fn lower_case_draws_as_capitals_and_unknown_characters_as_the_fallback() {
        assert_eq!(text_bitmap("wyd"), text_bitmap("WYD"));
        assert_eq!(text_bitmap("é"), text_bitmap("?"));
        assert_eq!(
            text_bitmap(""),
            TextBitmap {
                width: 0,
                height: 7,
                pixels: Vec::new()
            }
        );
    }
}
