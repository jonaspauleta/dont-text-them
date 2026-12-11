//! Share images: a monster, its name and flags, a verdict and the credit, drawn in the pixel font and encoded as PNG.

mod canvas;
mod encode;
mod layout;
mod verdict;

pub(crate) use canvas::{BACKGROUND, Canvas};
pub(crate) use encode::png;
pub use layout::{CREDIT, Format, Ink, Layout, ShareText, TextLine, layout, site_address};
pub use verdict::{Outcome, verdict};

use crate::sprite::{InvalidSeedKey, generate_sprite, monster_name, parse_seed_key};

/// The PNG share image of `seed_key` in `format`. `seconds` is the fight's length, when the visitor shared it, and
/// `app_url` the site address the credit names.
pub fn render(
    format: Format,
    seed_key: &str,
    outcome: Outcome,
    seconds: Option<u32>,
    app_url: &str,
) -> Result<Vec<u8>, InvalidSeedKey> {
    let flags = parse_seed_key(seed_key)?;
    let sprite = generate_sprite(seed_key)?;
    let name = monster_name(seed_key)?.name;
    let text = ShareText {
        verdict: verdict(seed_key, outcome, &name, seconds),
        name,
        flags: flags.map(|flag| flag.label.clone()),
        site: site_address(app_url),
    };

    Ok(encode::png(&canvas::paint(&layout(format, &text), &sprite)))
}
