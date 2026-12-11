use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::live::boss::{self, Boss};
use crate::live::echoes::{self, Echoes};
use crate::live::{band, presence, resisted};

/// Under this many awake in the band, the fight replays the night before as echoes.
const QUIET_BELOW: u64 = 5;

#[laravel::query]
pub struct StateQuery {
    /// The visitor's UTC offset in minutes.
    offset: i32,
}

/// The visitor's boss, with who is awake in its band and, on a quiet night, the night before's echoes.
#[derive(Serialize)]
struct BandBoss {
    #[serde(flatten)]
    boss: Boss,
    awake: u64,
    echoes: Option<Echoes>,
}

/// Everything live at once: who is awake, the urges resisted today, and the visitor's 2am boss while it is up. The
/// answer depends on the visitor's band, so no shared cache may keep it.
pub async fn show(Query(query): Query<StateQuery>) -> laravel::Result<Response> {
    let offset = query.offset;
    if !band::is_real(offset) {
        invalid!(offset => "The offset must be a real UTC offset.");
    }

    let boss = match boss::find(offset).await? {
        Some(boss) => Some(band_boss(boss).await?),
        None => None,
    };
    let body = json!({
        "awake": presence::awake().await?,
        "resisted": resisted::today().await?,
        "boss": boss,
    });

    Ok(Json(body).with_header("cache-control", "private, no-store"))
}

async fn band_boss(boss: Boss) -> laravel::Result<BandBoss> {
    let awake = presence::awake_in(boss.offset).await?;
    let echoes = if awake < QUIET_BELOW {
        echoes::night_before(boss.offset, band::night(boss.offset, laravel::now().timestamp())).await?
    } else {
        None
    };

    Ok(BandBoss { boss, awake, echoes })
}
