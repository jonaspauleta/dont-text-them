//! The Rust port of `resources/js/sprite/`. Both draw the same monster for a seed key, which
//! `tests/sprite_golden.rs` checks against `tests/golden/sprites.json`.

mod data;
mod font;
mod generate;
mod name;
mod prng;
mod seed;

pub use data::{Flag, SpriteData, data, flags};
pub use font::{TextBitmap, has_glyph, text_bitmap};
pub use generate::{Rgb, Sprite, generate_portrait, generate_sprite};
pub use name::{MonsterName, monster_name};
pub use prng::{Prng, seed_from};
pub use seed::{InvalidSeedKey, all_seed_keys, parse_seed_key};
