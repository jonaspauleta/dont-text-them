use png::{BitDepth, ColorType, Encoder};

use super::canvas::Canvas;

/// `canvas` as a PNG file.
pub fn png(canvas: &Canvas) -> Vec<u8> {
    let mut bytes = Vec::new();
    let width = u32::try_from(canvas.width).expect("share images are small");
    let height = u32::try_from(canvas.height).expect("share images are small");
    let mut encoder = Encoder::new(&mut bytes, width, height);
    encoder.set_color(ColorType::Rgba);
    encoder.set_depth(BitDepth::Eight);

    let mut writer = encoder.write_header().expect("writing to memory cannot fail");
    writer
        .write_image_data(&canvas.rgba)
        .expect("the buffer matches the header");
    writer.finish().expect("writing to memory cannot fail");

    bytes
}
