//! The site's icons: the link-preview monster's portrait, each art pixel a square block, drawn once and kept.

use std::sync::LazyLock;

use crate::card::{BACKGROUND, Canvas, png};
use crate::preview::DEFAULT_SEED_KEY;
use crate::sprite::{Rgb, Sprite, generate_portrait};

/// Where the PNG starts in the ICO file: after its 6-byte header and its one 16-byte entry.
pub const ICO_PNG_OFFSET: usize = 22;

const TAB_SIZE: usize = 192;
const TOUCH_SIZE: usize = 180;
/// The touch icon keeps a margin: the portrait is drawn inside this centred square.
const TOUCH_DRAWING_AREA: usize = 144;
const CLASSIC_SIZE: usize = 48;

static PORTRAIT: LazyLock<Sprite> =
    LazyLock::new(|| generate_portrait(DEFAULT_SEED_KEY).expect("the site's monster has a valid seed key"));
static TAB: LazyLock<Vec<u8>> = LazyLock::new(|| png(&draw(TAB_SIZE, fitting(TAB_SIZE), None)));
static TOUCH: LazyLock<Vec<u8>> =
    LazyLock::new(|| png(&draw(TOUCH_SIZE, fitting(TOUCH_DRAWING_AREA), Some(BACKGROUND))));
static CLASSIC: LazyLock<Vec<u8>> = LazyLock::new(|| ico(&png(&draw(CLASSIC_SIZE, fitting(CLASSIC_SIZE), None))));

/// The tab icon: a 192 by 192 PNG on a transparent background.
pub fn tab() -> &'static [u8] {
    &TAB
}

/// The touch icon: a 180 by 180 PNG on the share images' background.
pub fn touch() -> &'static [u8] {
    &TOUCH
}

/// The classic `/favicon.ico`: one 48 by 48 PNG on a transparent background.
pub fn classic() -> &'static [u8] {
    &CLASSIC
}

/// The largest whole-number scale at which the portrait fits in `size`.
fn fitting(size: usize) -> usize {
    size / PORTRAIT.width
}

/// The portrait at `scale`, centred on a `size` square of `background`, or of nothing.
fn draw(size: usize, scale: usize, background: Option<Rgb>) -> Canvas {
    let mut canvas = Canvas::filled(size, size, background);
    let margin = (size - PORTRAIT.width * scale) / 2;
    canvas.draw(&PORTRAIT, margin, margin, scale);

    canvas
}

/// An ICO file holding `png` alone: the header (reserved, type 1 for icons, one image), then its entry.
fn ico(png: &[u8]) -> Vec<u8> {
    let side = u8::try_from(CLASSIC_SIZE).expect("an ICO entry names sizes up to 255");
    let length = u32::try_from(png.len()).expect("the icon is small");
    let offset = u32::try_from(ICO_PNG_OFFSET).expect("the offset is small");
    let mut bytes = vec![0, 0, 1, 0, 1, 0, side, side, 0, 0, 1, 0, 32, 0];
    bytes.extend(length.to_le_bytes());
    bytes.extend(offset.to_le_bytes());
    bytes.extend(png);

    bytes
}
