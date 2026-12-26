//! The program's own icon, read from Windows for the "real icons" option (off by default).
//! It asks the shell for the file's 48 px icon, copies its pixels, and frees every handle.
//! Nothing is written anywhere; the caller keeps the results in memory.

use super::icon_image;
use std::path::PathBuf;

/// The icon of each file as a `data:image/png` (None when Windows gives none). Runs on its
/// own thread: the shell calls need COM in a single-threaded apartment of their own.
pub fn file_icons(paths: Vec<PathBuf>) -> Vec<(PathBuf, Option<String>)> {
    if paths.is_empty() {
        return Vec::new();
    }
    std::thread::spawn(move || {
        let _com = native::ComApartment::enter();
        paths.into_iter().map(|p| {
            let icon = native::icon_pixels(&p).and_then(|i| icon_image::trimmed(&i)).and_then(|i| icon_image::data_url(&i).ok());
            (p, icon)
        }).collect()
    })
    .join()
    .unwrap_or_else(|_| {
        eprintln!("[apps] the icon reader stopped unexpectedly");
        Vec::new()
    })
}

#[cfg(windows)]
mod native {
    use super::icon_image::{self, Rgba};
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::path::Path;
    use windows::core::HSTRING;
    use windows::Win32::Graphics::Gdi::{
        DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HDC,
        HGDIOBJ,
    };
    use windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES;
    use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED};
    use windows::Win32::UI::Controls::{IImageList, ILD_TRANSPARENT};
    use windows::Win32::UI::Shell::{SHGetFileInfoW, SHGetImageList, SHFILEINFOW, SHGFI_SYSICONINDEX, SHIL_EXTRALARGE};
    use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, HICON, ICONINFO};

    /// COM for this thread while it lives (left alone if it was already set up differently).
    pub struct ComApartment(bool);

    impl ComApartment {
        pub fn enter() -> Self {
            // SAFETY: plain COM set-up for the current thread, undone in Drop when it worked.
            Self(unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) }.is_ok())
        }
    }

    impl Drop for ComApartment {
        fn drop(&mut self) {
            if self.0 {
                // SAFETY: balances the successful CoInitializeEx of `enter`, on the same thread.
                unsafe { CoUninitialize() };
            }
        }
    }

    /// Frees an icon and its two bitmaps when dropped, whatever path the reading takes.
    struct OwnedIcon {
        icon: HICON,
        info: ICONINFO,
    }

    impl Drop for OwnedIcon {
        fn drop(&mut self) {
            // SAFETY: these handles were created for us by GetIcon / GetIconInfo and are freed once.
            unsafe {
                for bitmap in [self.info.hbmColor, self.info.hbmMask] {
                    if !bitmap.is_invalid() {
                        let _ = DeleteObject(HGDIOBJ(bitmap.0));
                    }
                }
                let _ = DestroyIcon(self.icon);
            }
        }
    }

    /// The screen's device context, released when dropped.
    struct ScreenDc(HDC);

    impl Drop for ScreenDc {
        fn drop(&mut self) {
            // SAFETY: obtained from GetDC(None) in `icon_pixels`.
            unsafe { ReleaseDC(None, self.0) };
        }
    }

    fn system_icon_index(path: &Path) -> Option<i32> {
        let mut info = SHFILEINFOW::default();
        let wide = HSTRING::from(path);
        let size = u32::try_from(size_of::<SHFILEINFOW>()).ok()?;
        // SAFETY: `info` is a valid, writable SHFILEINFOW of the size given.
        let found = unsafe { SHGetFileInfoW(&wide, FILE_FLAGS_AND_ATTRIBUTES(0), Some(&mut info), size, SHGFI_SYSICONINDEX) };
        (found != 0).then_some(info.iIcon)
    }

    /// 32-bit pixels of a bitmap, top row first.
    fn bitmap_bits(dc: HDC, bitmap: HBITMAP) -> Option<(u32, u32, Vec<u8>)> {
        let mut bm = BITMAP::default();
        let bm_size = i32::try_from(size_of::<BITMAP>()).ok()?;
        // SAFETY: `bm` is a writable BITMAP of the size given.
        if unsafe { GetObjectW(HGDIOBJ(bitmap.0), bm_size, Some((&raw mut bm).cast::<c_void>())) } == 0 {
            return None;
        }
        let (width, height) = (bm.bmWidth.unsigned_abs(), bm.bmHeight.unsigned_abs());
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: u32::try_from(size_of::<BITMAPINFOHEADER>()).ok()?,
                biWidth: i32::try_from(width).ok()?,
                biHeight: -i32::try_from(height).ok()?, // negative: top-down rows
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut pixels = vec![0u8; (width as usize) * (height as usize) * 4];
        // SAFETY: `pixels` holds width x height 32-bit pixels, as `info` describes.
        let lines = unsafe { GetDIBits(dc, bitmap, 0, height, Some(pixels.as_mut_ptr().cast()), &mut info, DIB_RGB_COLORS) };
        (u32::try_from(lines).ok() == Some(height)).then_some((width, height, pixels))
    }

    /// The file's extra-large (48 px) shell icon, or None.
    pub fn icon_pixels(path: &Path) -> Option<Rgba> {
        let index = system_icon_index(path)?;
        // SAFETY: COM is set up on this thread (`ComApartment`); the list is the shell's own.
        let list: IImageList = unsafe { SHGetImageList(SHIL_EXTRALARGE as i32) }.ok()?;
        // SAFETY: `index` comes from the same system image list.
        let icon = unsafe { list.GetIcon(index, ILD_TRANSPARENT.0) }.ok()?;
        let mut owned = OwnedIcon { icon, info: ICONINFO::default() };
        // SAFETY: `owned.info` is writable; its bitmaps are freed by OwnedIcon's Drop.
        unsafe { GetIconInfo(icon, &mut owned.info) }.ok()?;
        if owned.info.hbmColor.is_invalid() {
            return None; // monochrome icon: not worth a tile
        }
        // SAFETY: the screen DC, released by ScreenDc's Drop.
        let dc = ScreenDc(unsafe { GetDC(None) });
        let (width, height, colour) = bitmap_bits(dc.0, owned.info.hbmColor)?;
        let mask = bitmap_bits(dc.0, owned.info.hbmMask).map(|(_, _, m)| m);
        icon_image::from_bgra(width, height, &colour, mask.as_deref())
    }
}

#[cfg(not(windows))]
mod native {
    use super::icon_image::Rgba;
    use std::path::Path;

    pub struct ComApartment;

    impl ComApartment {
        pub fn enter() -> Self {
            Self
        }
    }

    pub fn icon_pixels(_path: &Path) -> Option<Rgba> {
        None
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    /// Reads a real icon from Windows: run by hand with `cargo test -- --ignored`.
    #[test]
    #[ignore = "calls the Windows shell"]
    fn reads_the_icon_of_a_system_program() {
        let icons = file_icons(vec![explorer_path()]);
        let url = icons[0].1.as_deref().expect("explorer.exe has an icon");
        assert!(url.starts_with("data:image/png;base64,"));
        assert!(url.len() > 500, "a real image, not an empty one");
        // ICON_DUMP=<folder> also writes the PNG there, to look at it.
        if let Some(dir) = std::env::var_os("ICON_DUMP") {
            let image = native::icon_pixels(&explorer_path()).and_then(|i| icon_image::trimmed(&i)).unwrap();
            std::fs::write(PathBuf::from(dir).join("explorer-icon.png"), icon_image::png(&image).unwrap()).unwrap();
        }
    }

    fn explorer_path() -> PathBuf {
        PathBuf::from(std::env::var_os("WINDIR").unwrap_or_else(|| "C:\\Windows".into())).join("explorer.exe")
    }
}
