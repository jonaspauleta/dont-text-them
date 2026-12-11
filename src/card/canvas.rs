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
    let mut canvas = Canvas::filled(layout.width, layout.height, Some(BACKGROUND));
    let (left, top, scale) = layout.sprite;
    canvas.draw(sprite, left, top, scale);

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
    /// A `width` by `height` canvas of `background`, fully opaque, or transparent when there is none.
    pub fn filled(width: usize, height: usize, background: Option<Rgb>) -> Self {
        let fill = background.map_or([0; 4], |[r, g, b]| [r, g, b, 255]);

        Self {
            width,
            height,
            rgba: fill.repeat(width * height),
        }
    }

    /// Draws `sprite` with its top left at `(left, top)`, each art pixel a `scale` square of opaque colour.
    pub fn draw(&mut self, sprite: &Sprite, left: usize, top: usize, scale: usize) {
        for (n, index) in sprite.pixels.iter().enumerate() {
            if *index != 0 {
                let (x, y) = (n % sprite.width, n / sprite.width);
                self.fill(
                    left + x * scale,
                    top + y * scale,
                    scale,
                    sprite.palette[usize::from(*index)],
                );
            }
        }
    }

    /// Fills a `size` by `size` square, clipped to the canvas.
    fn fill(&mut self, left: usize, top: usize, size: usize, [r, g, b]: Rgb) {
        let right = (left + size).min(self.width);
        for y in top..(top + size).min(self.height) {
            for x in left..right {
                let at = (y * self.width + x) * 4;
                self.rgba[at..at + 4].copy_from_slice(&[r, g, b, 255]);
            }
        }
    }
}
