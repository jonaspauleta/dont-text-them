use app::icon::{self, ICO_PNG_OFFSET};
use app::sprite::{Sprite, all_seed_keys, data, generate_portrait, parse_seed_key};
use laravel::axum::body::{Body, to_bytes};
use laravel::axum::http::Request;
use laravel::testing::prelude::*;
use tower::ServiceExt;

const PNG_SIGNATURE: &[u8] = b"\x89PNG\r\n\x1a\n";

/// The body type a seed key's monster is drawn with: the first type held by two or more flags, or else the first flag's.
fn body_type(seed_key: &str) -> String {
    let types = parse_seed_key(seed_key).unwrap().map(|flag| flag.type_id.clone());
    types
        .iter()
        .find(|type_id| types.iter().filter(|other| other == type_id).count() > 1)
        .unwrap_or(&types[0])
        .clone()
}

/// One seed key for each body type.
fn one_of_each_body() -> Vec<String> {
    let mut found: Vec<(String, String)> = Vec::new();
    for seed_key in all_seed_keys() {
        let body = body_type(&seed_key);
        if !found.iter().any(|(each, _)| *each == body) {
            found.push((body, seed_key));
        }
    }

    found.into_iter().map(|(_, seed_key)| seed_key).collect()
}

fn filled(portrait: &Sprite, x: usize, y: usize) -> bool {
    portrait.pixels[y * portrait.width + x] != 0
}

#[test]
fn every_body_has_a_square_portrait_of_its_body_alone() {
    let seed_keys = one_of_each_body();
    assert_eq!(seed_keys.len(), 7);

    for seed_key in seed_keys {
        let portrait = generate_portrait(&seed_key).unwrap();
        let side = portrait.width;
        assert_eq!(portrait.height, side, "{seed_key} is square");
        assert!(
            portrait.pixels.iter().any(|index| *index != 0),
            "{seed_key} is not empty"
        );

        let touches = |edge: &dyn Fn(usize) -> (usize, usize)| {
            (0..side).any(|n| {
                let (x, y) = edge(n);
                filled(&portrait, x, y)
            })
        };
        let left_and_right = touches(&|y| (0, y)) && touches(&|y| (side - 1, y));
        let top_and_bottom = touches(&|x| (x, 0)) && touches(&|x| (x, side - 1));
        assert!(left_and_right || top_and_bottom, "{seed_key} fills its square one way");

        let body = &data().bodies[&body_type(&seed_key)];
        let drawn: Vec<(usize, usize)> = body
            .bitmap
            .iter()
            .enumerate()
            .flat_map(|(y, row)| {
                row.chars()
                    .enumerate()
                    .filter(|(_, c)| *c != '.')
                    .map(move |(x, _)| (x, y))
            })
            .collect();
        let width = drawn.iter().map(|(x, _)| x).max().unwrap() - drawn.iter().map(|(x, _)| x).min().unwrap() + 1;
        let height = drawn.iter().map(|(_, y)| y).max().unwrap() - drawn.iter().map(|(_, y)| y).min().unwrap() + 1;
        assert_eq!(side, width.max(height), "{seed_key} is as large as its body");
        let (left, top) = ((side - width) / 2, (side - height) / 2);
        let (right, bottom) = (left + width - 1, top + height - 1);
        for y in 0..side {
            for x in 0..side {
                let inside = (left..=right).contains(&x) && (top..=bottom).contains(&y);
                assert!(
                    inside || !filled(&portrait, x, y),
                    "{seed_key} draws ({x}, {y}) outside its body"
                );
            }
        }
        let holds = |points: Vec<(usize, usize)>| points.into_iter().any(|(x, y)| filled(&portrait, x, y));
        assert!(holds((left..=right).map(|x| (x, top)).collect()), "{seed_key} top edge");
        assert!(
            holds((left..=right).map(|x| (x, bottom)).collect()),
            "{seed_key} bottom edge"
        );
        assert!(
            holds((top..=bottom).map(|y| (left, y)).collect()),
            "{seed_key} left edge"
        );
        assert!(
            holds((top..=bottom).map(|y| (right, y)).collect()),
            "{seed_key} right edge"
        );
    }
}

#[test]
fn the_site_monster_fills_a_24_pixel_square() {
    let portrait = generate_portrait("always-busy.brings-up-2019.closure-coffee").unwrap();

    assert_eq!((portrait.width, portrait.height), (24, 24));
}

/// The size and RGBA pixels of a PNG.
fn decode(png: &[u8]) -> (u32, u32, Vec<u8>) {
    let mut reader = png::Decoder::new(std::io::Cursor::new(png)).read_info().unwrap();
    let mut pixels = vec![0; reader.output_buffer_size().unwrap()];
    let frame = reader.next_frame(&mut pixels).unwrap();
    assert_eq!(frame.color_type, png::ColorType::Rgba);

    (frame.width, frame.height, pixels)
}

/// The site monster's portrait at `scale`, centred on a `size` square of `background`, as RGBA.
fn expected(size: usize, scale: usize, background: [u8; 4]) -> Vec<u8> {
    let portrait = generate_portrait("always-busy.brings-up-2019.closure-coffee").unwrap();
    let margin = (size - portrait.width * scale) / 2;
    let mut rgba = background.repeat(size * size);
    for y in 0..size {
        for x in 0..size {
            let (px, py) = (x.wrapping_sub(margin) / scale, y.wrapping_sub(margin) / scale);
            if x < margin || y < margin || px >= portrait.width || py >= portrait.height {
                continue;
            }
            let index = portrait.pixels[py * portrait.width + px];
            if index != 0 {
                let [r, g, b] = portrait.palette[usize::from(index)];
                rgba[(y * size + x) * 4..][..4].copy_from_slice(&[r, g, b, 255]);
            }
        }
    }

    rgba
}

#[test]
fn the_tab_icon_is_the_portrait_at_eight_times_on_nothing() {
    let (width, height, pixels) = decode(icon::tab());

    assert_eq!((width, height), (192, 192));
    assert!(
        pixels == expected(192, 8, [0; 4]),
        "the tab icon differs from the portrait"
    );
}

#[test]
fn the_touch_icon_is_the_portrait_at_six_times_on_the_card_background() {
    let (width, height, pixels) = decode(icon::touch());

    assert_eq!((width, height), (180, 180));
    assert!(
        pixels == expected(180, 6, [0x17, 0x12, 0x1f, 255]),
        "the touch icon differs from the portrait"
    );
}

#[test]
fn the_classic_icon_is_an_ico_holding_one_48_pixel_png() {
    let ico = icon::classic();
    let png = &ico[ICO_PNG_OFFSET..];

    assert_eq!(&ico[0..6], [0, 0, 1, 0, 1, 0]);
    assert_eq!(&ico[6..14], [48, 48, 0, 0, 1, 0, 32, 0]);
    assert_eq!(u32::from_le_bytes(ico[14..18].try_into().unwrap()) as usize, png.len());
    assert_eq!(u32::from_le_bytes(ico[18..22].try_into().unwrap()), 22);
    assert_eq!(ICO_PNG_OFFSET, 22);
    assert!(png.starts_with(PNG_SIGNATURE));
    let (width, height, pixels) = decode(png);
    assert_eq!((width, height), (48, 48));
    assert!(
        pixels == expected(48, 2, [0; 4]),
        "the classic icon differs from the portrait"
    );
}

async fn body(app: &Application, path: &str) -> Vec<u8> {
    let request = Request::get(path).body(Body::empty()).unwrap();
    let response = app.clone().into_router().oneshot(request).await.unwrap();

    to_bytes(response.into_body(), usize::MAX).await.unwrap().to_vec()
}

#[laravel::test]
async fn the_icons_are_served_from_memory(app: Application) {
    for (path, content_type, bytes) in [
        ("/favicon.ico", "image/x-icon", icon::classic()),
        ("/icon.png", "image/png", icon::tab()),
        ("/apple-touch-icon.png", "image/png", icon::touch()),
    ] {
        app.get(path)
            .await
            .assert_ok()
            .assert_header("content-type", content_type)
            .assert_header("cache-control", "public, max-age=86400")
            .assert_header_missing("set-cookie");
        assert_eq!(body(&app, path).await, bytes, "{path}");
    }
}
