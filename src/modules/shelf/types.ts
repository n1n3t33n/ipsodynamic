/** Mirrors `modules::shelf::model::ShelfView`. Paths stay in Rust. */
export interface ShelfItem {
  id: number;
  name: string;
  isDir: boolean;
  missing: boolean;
}
