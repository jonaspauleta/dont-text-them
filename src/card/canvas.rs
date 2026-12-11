use super::layout::{Ink, Layout};
use crate::sprite::{Rgb, Sprite, text_bitmap};

/// An RGBA image, row by row from the top left. A share image is opaque; an icon may not be.
pub struct Canvas {
    pub width: usize,
    pub height: usize,
    pub rgba: Vec<u8>,
}

pub(crate) const BACKGROUND: Rgb = [0x17, 0x12, 0x1f];

/// Draws `layout` with `sprite` on a fresh canvas.
pub fn paint(layout: &Layout, sprite: &Sprite) -> Canvas {
    let mut canvas = Canvas {
        width: layout.width,
        height: layout.height,
        rgba: [BACKGROUND[0], BACKGROUND[1], BACKGROUND[2], 255].repeat(layout.width * layout.height),
    };

    let (left, top, scale) = layout.sprite;
    for (n, index) in sprite.pixels.iter().enumerate() {
        if *index != 0 {
            let (x, y) = (n % sprite.width, n / sprite.width);
            canvas.fill(
                left + x * scale,
                top + y * scale,
                scale,
                sprite.palette[usize::from(*index)],
            );
        }
    }

    for line in &layout.lines {
        let bitmap = text_bitmap(&line.text);
        for (n, ink) in bitmap.pixels.iter().enumerate() {
            if *ink == 1 {
                let (x, y) = (n % bitmap.width, n / bitmap.width);
                canvas.fill(
                    line.x + x * line.scale,
                    line.y + y * line.scale,
                    line.scale,
                    colour(line.ink),
                );
            }
        }
    }

    canvas
}

fn colour(ink: Ink) -> Rgb {
    match ink {
        Ink::Name | Ink::Verdict => [0xf4, 0xf1, 0xea],
        Ink::Flag => [0xff, 0x8f, 0xa6],
        Ink::Credit => [0x8b, 0x8f, 0xa3],
    }
}

impl Canvas {
    /// Fills a `size` by `size` square, clipped to the canvas.
    fn fill(&mut self, left: usize, top: usize, size: usize, [r, g, b]: Rgb) {
        let right = (left + size).min(self.width);
        for y in top..(top + size).min(self.height) {
            for x in left..right {
                let at = (y * self.width + x) * 4;
                self.rgba[at..at + 3].copy_from_slice(&[r, g, b]);
            }
        }
    }
}
