use app::sprite::{self, Sprite, all_seed_keys, generate_sprite, monster_name};
use serde::Deserialize;
use sha2::{Digest, Sha256};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GoldenFile {
    version: u32,
    all_sprites_sha256: String,
    vectors: Vec<GoldenVector>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GoldenVector {
    seed_key: String,
    sha256: String,
    name: String,
    level: u32,
}

fn golden() -> GoldenFile {
    serde_json::from_str(include_str!("golden/sprites.json")).unwrap()
}

#[test]
fn the_golden_file_is_for_this_data_version() {
    assert_eq!(golden().version, sprite::data().version);
}

#[test]
fn every_golden_vector_draws_and_names_the_same_monster() {
    for vector in golden().vectors {
        let mut hash = Sha256::new();
        update(&mut hash, &generate_sprite(&vector.seed_key).unwrap());
        let name = monster_name(&vector.seed_key).unwrap();

        assert_eq!(hex(hash), vector.sha256, "pixels of {}", vector.seed_key);
        assert_eq!(name.name, vector.name, "name of {}", vector.seed_key);
        assert_eq!(name.level, vector.level, "level of {}", vector.seed_key);
    }
}

#[test]
fn all_2024_sprites_hash_to_the_golden_value() {
    let keys = all_seed_keys();
    let mut hash = Sha256::new();
    for seed_key in &keys {
        update(&mut hash, &generate_sprite(seed_key).unwrap());
    }

    assert_eq!(keys.len(), 2024);
    assert_eq!(hex(hash), golden().all_sprites_sha256);
}

fn update(hash: &mut Sha256, sprite: &Sprite) {
    hash.update(&sprite.pixels);
    hash.update(sprite.palette.as_flattened());
}

fn hex(hash: Sha256) -> String {
    hash.finalize().iter().map(|byte| format!("{byte:02x}")).collect()
}
