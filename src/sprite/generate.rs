use super::data::{Body, Flag, Point, Rows, Slot, data, pixel_index};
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
    let monster = Monster::read(seed_key)?;
    let mut pixels = vec![0; sprite.width * sprite.height];
    let icon_in = |slot: Slot| {
        let position = sprite
            .slots
            .iter()
            .position(|each| *each == slot)
            .expect("every slot is used");

        &sprite.icons[&monster.flags[position].id]
    };

    stamp(
        &mut pixels,
        &sprite.frames.back.bitmap,
        (sprite.frames.back.x, sprite.frames.back.y),
    );
    stamp(&mut pixels, icon_in(Slot::Back), sprite.frames.back.icon);
    monster.stamp_face(&mut pixels);
    stamp(&mut pixels, icon_in(Slot::Held), monster.body.hand);
    stamp(
        &mut pixels,
        &sprite.frames.top.bitmap,
        (sprite.frames.top.x, sprite.frames.top.y),
    );
    stamp(&mut pixels, icon_in(Slot::Top), sprite.frames.top.icon);

    Ok(Sprite {
        width: sprite.width,
        height: sprite.height,
        pixels,
        palette: palette(monster.minor),
    })
}

/// The monster of `seed_key` alone: its body, eyes and mouth as `generate_sprite` draws them, without frames or icons,
/// trimmed and centred in the smallest square that holds it. An odd pixel left over goes to the right or the bottom.
pub fn generate_portrait(seed_key: &str) -> Result<Sprite, InvalidSeedKey> {
    let sprite = data();
    let monster = Monster::read(seed_key)?;
    let mut pixels = vec![0; sprite.width * sprite.height];
    monster.stamp_face(&mut pixels);

    let filled: Vec<Point> = (0..pixels.len())
        .filter(|n| pixels[*n] != 0)
        .map(|n| (n % sprite.width, n / sprite.width))
        .collect();
    let (left, right) = bounds(filled.iter().map(|(x, _)| *x));
    let (top, bottom) = bounds(filled.iter().map(|(_, y)| *y));
    let (width, height) = (right - left + 1, bottom - top + 1);
    let side = width.max(height);
    let (shift_x, shift_y) = ((side - width) / 2, (side - height) / 2);

    let mut square = vec![0; side * side];
    for (x, y) in filled {
        square[(y - top + shift_y) * side + x - left + shift_x] = pixels[y * sprite.width + x];
    }

    Ok(Sprite {
        width: side,
        height: side,
        pixels: square,
        palette: palette(monster.minor),
    })
}

/// What a seed key chooses for its monster: the flags, the body, one eyes and one mouth, and the palette's type.
struct Monster {
    flags: [&'static Flag; 3],
    body: &'static Body,
    eyes: &'static Rows,
    mouth: &'static Rows,
    minor: &'static str,
}

impl Monster {
    fn read(seed_key: &str) -> Result<Self, InvalidSeedKey> {
        let sprite = data();
        let flags = parse_seed_key(seed_key)?;
        let (dominant, minor) = dominant_types([&flags[0].type_id, &flags[1].type_id, &flags[2].type_id]);
        let mut random = Prng::new(seed_from(seed_key, sprite.version, SPRITE_STREAM));
        let eyes = &sprite.eyes[random.below(sprite.eyes.len())];
        let mouth = &sprite.mouths[random.below(sprite.mouths.len())];

        Ok(Self {
            flags,
            body: &sprite.bodies[dominant],
            eyes,
            mouth,
            minor,
        })
    }

    /// The body, then its eyes and mouth.
    fn stamp_face(&self, pixels: &mut [u8]) {
        stamp(pixels, &self.body.bitmap, (self.body.x, self.body.y));
        stamp(pixels, self.eyes, self.body.eyes);
        stamp(pixels, self.mouth, self.body.mouth);
    }
}

/// Copies the drawn pixels of `rows` onto `pixels` with their top left at `(left, top)`.
fn stamp(pixels: &mut [u8], rows: &Rows, (left, top): Point) {
    let width = data().width;
    for (y, row) in rows.iter().enumerate() {
        for (x, character) in row.chars().enumerate() {
            let index = pixel_index(character);
            if index != 0 {
                pixels[(top + y) * width + left + x] = index;
            }
        }
    }
}

/// The smallest and largest of `values`, which has at least one.
fn bounds(values: impl Iterator<Item = usize> + Clone) -> (usize, usize) {
    (
        values.clone().min().expect("a body has pixels"),
        values.max().expect("a body has pixels"),
    )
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
