//! The seeded random source shared with `resources/js/sprite/prng.ts`, which spells out every step.

const FNV_OFFSET: u32 = 0x811c_9dc5;
const FNV_PRIME: u32 = 0x0100_0193;

/// FNV-1a, 32-bit, over the UTF-8 bytes of `text`.
pub fn fnv1a32(text: &str) -> u32 {
    text.bytes().fold(FNV_OFFSET, |hash, byte| {
        (hash ^ u32::from(byte)).wrapping_mul(FNV_PRIME)
    })
}

/// The starting state for one use of a monster's randomness: FNV-1a of `{version}:{stream}:{seed_key}`.
pub fn seed_from(seed_key: &str, version: u32, stream: &str) -> u32 {
    fnv1a32(&format!("{version}:{stream}:{seed_key}"))
}

/// Mulberry32.
pub struct Prng {
    state: u32,
}

impl Prng {
    pub const fn new(seed: u32) -> Self {
        Self { state: seed }
    }

    pub const fn next(&mut self) -> u32 {
        self.state = self.state.wrapping_add(0x6d2b_79f5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));

        t ^ (t >> 14)
    }

    /// A whole number from 0 to `bound - 1`: the next draw modulo `bound`.
    ///
    /// # Panics
    ///
    /// Panics when `bound` is 0.
    pub fn below(&mut self, bound: usize) -> usize {
        let bound = u32::try_from(bound).expect("below() needs a bound that fits in 32 bits");
        assert!(bound > 0, "below() needs a bound of at least 1");

        (self.next() % bound) as usize
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fnv1a32_matches_the_reference_values() {
        assert_eq!(fnv1a32(""), 0x811c_9dc5);
        assert_eq!(fnv1a32("a"), 0xe40c_292c);
        assert_eq!(fnv1a32("foobar"), 0xbf9c_f968);
    }

    #[test]
    fn mulberry32_matches_the_reference_sequence() {
        let mut random = Prng::new(0);

        assert_eq!(
            [random.next(), random.next(), random.next()],
            [1_144_304_738, 1_416_247, 958_946_056]
        );
    }
}
