use super::data::{Point, Rows, Slot, data, pixel_index};
use super::prng::{Prng, seed_from};
use super::seed::{InvalidSeedKey, parse_seed_key};

pub type Rgb = [u8; 3];

pub struct Sprite {
    pub width: usize,
    pub height: usize,
    /// Palette indexes, row by row from the top left. 0 is transparent.
    pub pixels: Vec<u8>,
    /// 16 colours, one per palette index. Index 0 is transparent and stored as black.
    pub palette: [Rgb; 16],
}

/// The randomness stream the sprite draws from (see `seed_from`).
const SPRITE_STREAM: &str = "sprite";

/// Draws the monster of `seed_key`, following `drawMonster` in `resources/js/sprite/generate.ts` step by step.
pub fn generate_sprite(seed_key: &str) -> Result<Sprite, InvalidSeedKey> {
    let sprite = data();
    let flags = parse_seed_key(seed_key)?;
    let (dominant, minor) = dominant_types([&flags[0].type_id, &flags[1].type_id, &flags[2].type_id]);
    let body = &sprite.bodies[dominant];
    let mut random = Prng::new(seed_from(seed_key, sprite.version, SPRITE_STREAM));
    let eyes = &sprite.eyes[random.below(sprite.eyes.len())];
    let mouth = &sprite.mouths[random.below(sprite.mouths.len())];

    let mut pixels = vec![0; sprite.width * sprite.height];
    let mut stamp = |rows: &Rows, (left, top): Point| {
        for (y, row) in rows.iter().enumerate() {
            for (x, character) in row.chars().enumerate() {
                let index = pixel_index(character);
                if index != 0 {
                    pixels[(top + y) * sprite.width + left + x] = index;
                }
            }
        }
    };
    let icon_in = |slot: Slot| {
        let position = sprite
            .slots
            .iter()
            .position(|each| *each == slot)
            .expect("every slot is used");

        &sprite.icons[&flags[position].id]
    };

    stamp(&sprite.frames.back.bitmap, (sprite.frames.back.x, sprite.frames.back.y));
    stamp(icon_in(Slot::Back), sprite.frames.back.icon);
    stamp(&body.bitmap, (body.x, body.y));
    stamp(eyes, body.eyes);
    stamp(mouth, body.mouth);
    stamp(icon_in(Slot::Held), body.hand);
    stamp(&sprite.frames.top.bitmap, (sprite.frames.top.x, sprite.frames.top.y));
    stamp(icon_in(Slot::Top), sprite.frames.top.icon);

    Ok(Sprite {
        width: sprite.width,
        height: sprite.height,
        pixels,
        palette: palette(minor),
    })
}

/// The body's type (the first held by two or more flags, or else the first flag's) and the palette's type (the
/// first other type, or the body's when all three flags share it).
fn dominant_types(types: [&str; 3]) -> (&str, &str) {
    let dominant = types
        .into_iter()
        .find(|type_id| types.iter().filter(|other| *other == type_id).count() > 1)
        .unwrap_or(types[0]);
    let minor = types
        .into_iter()
        .find(|type_id| *type_id != dominant)
        .unwrap_or(dominant);

    (dominant, minor)
}

fn palette(type_id: &str) -> [Rgb; 16] {
    let sprite = data();
    let mut palette = [[0; 3]; 16];
    let colours = sprite.palettes[type_id].iter().chain(&sprite.shared_colors);
    for (slot, hex) in palette.iter_mut().skip(1).zip(colours) {
        *slot = rgb(hex);
    }

    palette
}

/// `#rrggbb` as three bytes.
pub(crate) fn rgb(hex: &str) -> Rgb {
    let channel = |start: usize| u8::from_str_radix(&hex[start..start + 2], 16).expect("colours are #rrggbb");

    [channel(1), channel(3), channel(5)]
}
