//! Turns the pixels Windows gives for an icon into a `data:image/png` the UI can show
//! (the CSP allows `data:` images). Pure: no Windows call, so it is tested everywhere.

/// Bytes per pixel of the 32-bit bitmaps read from an icon.
const BPP: usize = 4;

/// RGBA pixels with straight alpha, row by row from the top.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Rgba {
    pub width: u32,
    pub height: u32,
    pub pixels: Vec<u8>,
}

/// From the BGRA colour bitmap of an icon. Old icons have no alpha channel (all zero):
/// their AND mask then says which pixels are transparent (white in the mask = transparent).
pub fn from_bgra(width: u32, height: u32, bgra: &[u8], mask: Option<&[u8]>) -> Option<Rgba> {
    let len = (width as usize).checked_mul(height as usize)?.checked_mul(BPP)?;
    if width == 0 || height == 0 || bgra.len() < len {
        return None;
    }
    let has_alpha = bgra[..len].as_chunks::<BPP>().0.iter().any(|p| p[3] != 0);
    let pixels = bgra[..len]
        .as_chunks::<BPP>()
        .0
        .iter()
        .enumerate()
        .flat_map(|(i, p)| {
            let alpha = if has_alpha {
                p[3]
            } else {
                match mask.and_then(|m| m.get(i * BPP)) {
                    Some(&bit) if bit != 0 => 0,
                    _ => 255,
                }
            };
            [p[2], p[1], p[0], alpha]
        })
        .collect();
    Some(Rgba { width, height, pixels })
}

/// The smallest square around the visible pixels (alpha above a trace), so an icon that only
/// exists in a small size, drawn in the corner of a larger cell, fills its tile. A fully
/// transparent image gives None.
pub fn trimmed(image: &Rgba) -> Option<Rgba> {
    const VISIBLE: u8 = 8;
    let (w, h) = (image.width as usize, image.height as usize);
    let alpha = |x: usize, y: usize| image.pixels[(y * w + x) * BPP + 3];
    let mut bounds: Option<(usize, usize, usize, usize)> = None;
    for y in 0..h {
        for x in 0..w {
            if alpha(x, y) > VISIBLE {
                let (x0, y0, x1, y1) = bounds.unwrap_or((x, y, x, y));
                bounds = Some((x0.min(x), y0.min(y), x1.max(x), y1.max(y)));
            }
        }
    }
    let (x0, y0, x1, y1) = bounds?;
    // Grow the box to a square, centred on the content and kept inside the image.
    let side = (x1 - x0 + 1).max(y1 - y0 + 1).min(w.min(h));
    let start = |lo: usize, hi: usize, size: usize| {
        let centre = (lo + hi).div_ceil(2);
        centre.saturating_sub(side / 2).min(size - side)
    };
    let (sx, sy) = (start(x0, x1, w), start(y0, y1, h));
    let pixels = (sy..sy + side).flat_map(|y| image.pixels[(y * w + sx) * BPP..(y * w + sx + side) * BPP].to_vec()).collect();
    let side = u32::try_from(side).ok()?;
    Some(Rgba { width: side, height: side, pixels })
}

pub fn png(image: &Rgba) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut encoder = png::Encoder::new(&mut out, image.width, image.height);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(&image.pixels).map_err(|e| e.to_string())?;
    writer.finish().map_err(|e| e.to_string())?;
    Ok(out)
}

const BASE64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

pub fn base64(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk.iter().enumerate().fold(0u32, |acc, (i, &b)| acc | (u32::from(b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= chunk.len() {
                out.push(BASE64[((n >> (18 - 6 * i)) & 0x3f) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

/// The `src` of an `<img>` for these pixels.
pub fn data_url(image: &Rgba) -> Result<String, String> {
    Ok(format!("data:image/png;base64,{}", base64(&png(image)?)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bgra(width: usize, height: usize, pixel: impl Fn(usize, usize) -> [u8; 4]) -> Vec<u8> {
        let pixel = &pixel;
        (0..height).flat_map(|y| (0..width).flat_map(move |x| pixel(x, y))).collect()
    }

    #[test]
    fn colour_bitmaps_become_rgba() {
        let image = from_bgra(1, 1, &[10, 20, 30, 200], None).unwrap();
        assert_eq!(image.pixels, vec![30, 20, 10, 200]);
        assert!(from_bgra(2, 2, &[0; 4], None).is_none(), "too few bytes");
        assert!(from_bgra(0, 1, &[], None).is_none());
    }

    #[test]
    fn icons_without_alpha_use_their_mask() {
        let colour = [1, 2, 3, 0, 4, 5, 6, 0];
        let mask = [0, 0, 0, 0, 255, 255, 255, 0];
        let image = from_bgra(2, 1, &colour, Some(&mask)).unwrap();
        assert_eq!(image.pixels, vec![3, 2, 1, 255, 6, 5, 4, 0]);
        assert_eq!(from_bgra(1, 1, &[1, 2, 3, 0], None).unwrap().pixels[3], 255, "no mask: opaque");
    }

    #[test]
    fn small_icons_are_cropped_to_a_square() {
        // A 4x4 cell whose only visible pixels are a 2x2 block in the top-left corner.
        let raw = bgra(4, 4, |x, y| if x < 2 && y < 2 { [9, 9, 9, 255] } else { [0, 0, 0, 0] });
        let cropped = trimmed(&from_bgra(4, 4, &raw, None).unwrap()).unwrap();
        assert_eq!((cropped.width, cropped.height), (2, 2));
        assert!(cropped.pixels.as_chunks::<4>().0.iter().all(|p| p[3] == 255));
        // A wide shape gives a square that still holds it.
        let wide = bgra(4, 4, |_, y| if y == 1 { [9, 9, 9, 255] } else { [0, 0, 0, 0] });
        assert_eq!(trimmed(&from_bgra(4, 4, &wide, None).unwrap()).unwrap().width, 4);
        let empty = from_bgra(2, 2, &[0; 16], Some(&[255; 16])).unwrap();
        assert!(trimmed(&empty).is_none());
    }

    #[test]
    fn base64_matches_the_standard_alphabet() {
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"f"), "Zg==");
        assert_eq!(base64(b"fo"), "Zm8=");
        assert_eq!(base64(b"foo"), "Zm9v");
        assert_eq!(base64(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn pixels_become_a_png_data_url() {
        let image = from_bgra(2, 2, &[50; 16], None).unwrap();
        let bytes = png(&image).unwrap();
        assert_eq!(&bytes[..8], b"\x89PNG\r\n\x1a\n");
        assert!(data_url(&image).unwrap().starts_with("data:image/png;base64,iVBORw0KGgo"));
    }
}
