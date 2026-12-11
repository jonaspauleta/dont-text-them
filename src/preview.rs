//! What link previews read: the tags that `/`, `/m/{seedKey}` and `/slop` carry in their head, each with the share card
//! it shows. Every address in them is built on the application URL, never on the host a request came in by.

use std::sync::LazyLock;

use laravel::head::{Head, ImageType, OgImage};
use serde::Deserialize;

use crate::slop::ORIGIN;
use crate::sprite::{monster_name, parse_seed_key};

/// The size of a share card (see `card::Format::Card`), which a preview needs to be told.
const CARD_WIDTH: u32 = 1200;
const CARD_HEIGHT: u32 = 630;

/// The monster that stands for the game wherever no monster was asked for.
const DEFAULT_SEED_KEY: &str = "always-busy.brings-up-2019.closure-coffee";

#[derive(Deserialize)]
struct Copy {
    premise: Vec<String>,
}

static PREMISE: LazyLock<String> = LazyLock::new(|| {
    serde_json::from_str::<Copy>(include_str!("../resources/data/copy.json"))
        .expect("copy.json is valid")
        .premise
        .remove(0)
});

/// The game's front page.
pub fn home(app_url: &str) -> Head {
    page(app_url, "/", None, &PREMISE, DEFAULT_SEED_KEY)
}

/// A monster's link. An address that names no monster gets the front page's tags, so none points at a card that is not there.
pub fn monster(app_url: &str, seed_key: &str) -> Head {
    if parse_seed_key(seed_key).is_err() {
        return home(app_url);
    }
    let name = monster_name(seed_key).expect("a valid seed key has a name").name;

    page(
        app_url,
        &format!("/m/{seed_key}"),
        Some(&name),
        "Someone built your ex. Beat it before you text it.",
        seed_key,
    )
}

/// The receipts page.
pub fn slop(app_url: &str) -> Head {
    page(app_url, "/slop", Some("AI slop audit"), ORIGIN, DEFAULT_SEED_KEY)
}

fn page(app_url: &str, path: &str, title: Option<&str>, description: &str, card_seed_key: &str) -> Head {
    let site = app_url.trim_end_matches('/');
    let url = format!("{site}{path}");
    let name = monster_name(card_seed_key).expect("a card names a valid monster").name;
    let image = OgImage::new(format!("{site}/card/{card_seed_key}/win.png"))
        .mime(ImageType::Png)
        .size(CARD_WIDTH, CARD_HEIGHT)
        .alt(format!("{name}, defeated."));
    let head = Head::new()
        .description(description)
        .canonical_url(&url)
        .meta("og:url", &url)
        .og_image(image);

    match title {
        Some(title) => head.title(title),
        None => head,
    }
}
