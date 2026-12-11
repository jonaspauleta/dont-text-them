use laravel::config::Section;

/// The share images under `/card` and `/story`.
#[derive(Clone, Section)]
pub struct Share {
    /// How many share images may be drawn at once. A story holds about 8 MB while it is drawn, and drawing takes a
    /// thread of its own.
    #[env("SHARE_RENDERS", default = 2)]
    pub renders: usize,
}
