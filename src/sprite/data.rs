use std::collections::HashMap;
use std::sync::LazyLock;

use serde::Deserialize;

/// A bitmap as rows of text, one character per pixel: `.` is index 0 (transparent), `1` to `9` and
/// `a` to `f` are palette indexes 1 to 15.
pub type Rows = Vec<String>;

/// A pixel position on the sprite, x then y, from the top left.
pub type Point = (usize, usize);

#[derive(Debug, Deserialize)]
pub struct SpriteData {
    /// Raised whenever the art or the generator changes what any seed key draws.
    pub version: u32,
    pub width: usize,
    pub height: usize,
    /// Palette indexes 1 to 6 for each type.
    pub palettes: HashMap<String, Vec<String>>,
    /// Palette indexes 7 to 15, the same for every monster.
    #[serde(rename = "sharedColors")]
    pub shared_colors: Vec<String>,
    pub bodies: HashMap<String, Body>,
    pub eyes: Vec<Rows>,
    pub mouths: Vec<Rows>,
    pub slots: Vec<Slot>,
    pub frames: Frames,
    /// One icon per flag id.
    pub icons: HashMap<String, Rows>,
    pub font: Font,
}

#[derive(Debug, Deserialize)]
pub struct Body {
    pub x: usize,
    pub y: usize,
    pub eyes: Point,
    pub mouth: Point,
    pub hand: Point,
    pub bitmap: Rows,
}

#[derive(Debug, Deserialize)]
pub struct Frames {
    pub top: Frame,
    pub back: Frame,
}

/// What holds an icon in the top or back slot. `icon` is where the icon's top left pixel goes.
#[derive(Debug, Deserialize)]
pub struct Frame {
    pub x: usize,
    pub y: usize,
    pub icon: Point,
    pub bitmap: Rows,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Slot {
    Top,
    Held,
    Back,
}

#[derive(Debug, Deserialize)]
pub struct Font {
    pub width: usize,
    pub height: usize,
    /// Blank columns between two glyphs.
    pub spacing: usize,
    /// Drawn for any character without a glyph.
    pub fallback: char,
    pub glyphs: HashMap<char, Rows>,
}

#[derive(Debug, Deserialize)]
pub struct Flag {
    pub id: String,
    pub label: String,
    #[serde(rename = "type")]
    pub type_id: String,
    pub adjective: String,
    pub archetype: String,
}

static SPRITE: LazyLock<SpriteData> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../resources/data/sprite.json")).expect("sprite.json is valid")
});

static FLAGS: LazyLock<Vec<Flag>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../resources/data/flags.json")).expect("flags.json is valid")
});

/// The shared sprite tables, embedded at compile time.
pub fn data() -> &'static SpriteData {
    &SPRITE
}

/// Every red flag, embedded at compile time.
pub fn flags() -> &'static [Flag] {
    &FLAGS
}

/// The palette index of one bitmap character.
pub fn pixel_index(character: char) -> u8 {
    character.to_digit(16).map_or(0, |index| index as u8)
}
