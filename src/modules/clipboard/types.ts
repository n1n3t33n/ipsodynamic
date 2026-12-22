/** Mirrors `modules::clipboard::history::EntryPreview`. Full texts never leave Rust. */
export interface ClipEntry {
  id: number;
  preview: string;
  chars: number;
  lines: number;
  copiedMs: number;
}
