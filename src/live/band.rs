//! A visitor's band is their UTC offset in minutes. Each band has its own 2am, worked out from the offset and the
//! server's clock alone, so nothing has to be scheduled.

use laravel::time::Timestamp;

/// The westernmost offset in use, -12:00.
pub const WESTERNMOST: i32 = -12 * 60;
/// The easternmost offset in use, +14:00.
pub const EASTERNMOST: i32 = 14 * 60;
/// Every offset in use is a whole number of quarter hours.
pub const STEP: i32 = 15;

const HOUR: i64 = 60 * 60;
const DAY: i64 = 24 * HOUR;

/// Whether `offset` could be a real band: a whole number of quarter hours from -12:00 to +14:00.
pub fn is_real(offset: i32) -> bool {
    (WESTERNMOST..=EASTERNMOST).contains(&offset) && offset % STEP == 0
}

/// Whether the band's local time at `at` is from 02:00 to 02:59.
pub fn is_2am(offset: i32, at: Timestamp) -> bool {
    local_seconds(offset, at).rem_euclid(DAY) / HOUR == 2
}

/// The band's local date at `at`, as days since 1970-01-01. It names one night's boss.
pub fn night(offset: i32, at: Timestamp) -> i64 {
    local_seconds(offset, at).div_euclid(DAY)
}

/// How far into its local hour the band is at `at`, in seconds.
pub fn second_of_hour(offset: i32, at: Timestamp) -> u32 {
    u32::try_from(local_seconds(offset, at).rem_euclid(HOUR)).expect("a second within an hour")
}

/// The band's local time, as seconds since the epoch on a clock that reads the band's time as if it were UTC.
fn local_seconds(offset: i32, at: Timestamp) -> i64 {
    at.as_second() + i64::from(offset) * 60
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(text: &str) -> Timestamp {
        text.parse().expect("a timestamp")
    }

    fn real_offsets() -> impl Iterator<Item = i32> {
        (WESTERNMOST..=EASTERNMOST).step_by(STEP as usize)
    }

    #[test]
    fn real_offsets_are_quarter_hours_from_minus_12_to_plus_14() {
        assert_eq!(real_offsets().count(), 105);
        for offset in [-720, -570, 0, 60, 330, 345, 525, 765, 840] {
            assert!(is_real(offset), "{offset}");
        }
        for offset in [-735, 855, 1, 20, 335, -1, i32::MIN, i32::MAX] {
            assert!(!is_real(offset), "{offset}");
        }
    }

    #[test]
    fn each_real_band_is_at_2am_for_exactly_its_own_hour_of_a_simulated_day() {
        let midnight = at("2026-12-11T00:00:00Z").as_second();

        for offset in real_offsets() {
            let mut minutes_at_2am = Vec::new();
            for minute in 0..24 * 60 {
                let now = Timestamp::from_second(midnight + minute * 60).unwrap();
                if is_2am(offset, now) {
                    minutes_at_2am.push(minute);
                }
            }

            // The band's 02:00 is 120 minutes after its midnight, which is `offset` minutes before UTC's.
            let first = (120 - i64::from(offset)).rem_euclid(24 * 60);
            let mut expected: Vec<i64> = (first..first + 60).map(|minute| minute % (24 * 60)).collect();
            expected.sort_unstable();
            assert_eq!(minutes_at_2am, expected, "offset {offset}");
        }
    }

    #[test]
    fn half_and_three_quarter_hour_bands_turn_at_their_own_minute() {
        assert!(!is_2am(330, at("2026-12-11T20:29:59Z")));
        assert!(is_2am(330, at("2026-12-11T20:30:00Z")));
        assert!(is_2am(330, at("2026-12-11T21:29:59Z")));
        assert!(!is_2am(330, at("2026-12-11T21:30:00Z")));

        assert!(!is_2am(345, at("2026-12-11T20:14:59Z")));
        assert!(is_2am(345, at("2026-12-11T20:15:00Z")));
        assert!(!is_2am(345, at("2026-12-11T21:15:00Z")));
    }

    #[test]
    fn the_night_is_the_bands_local_date() {
        // 02:30 on the 12th in +14:00 is still the 11th in UTC.
        assert_eq!(
            night(840, at("2026-12-11T12:30:00Z")),
            night(0, at("2026-12-12T02:30:00Z"))
        );
        assert_eq!(
            night(-720, at("2026-12-12T14:30:00Z")),
            night(0, at("2026-12-12T02:30:00Z"))
        );
    }

    #[test]
    fn the_second_of_the_hour_follows_the_bands_clock() {
        assert_eq!(second_of_hour(0, at("2026-12-11T02:14:30Z")), 14 * 60 + 30);
        assert_eq!(second_of_hour(330, at("2026-12-11T20:44:30Z")), 14 * 60 + 30);
        assert_eq!(second_of_hour(-570, at("2026-12-11T11:44:30Z")), 14 * 60 + 30);
    }
}
