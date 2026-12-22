/** Which squares of the card the reader has marked, and what is missing for a line. */
export interface Square {
  row: number;
  col: number;
  key?: string;
  free?: boolean;
}

const range = [0, 1, 2, 3, 4];
const LINES: { id: string; at: [row: number, col: number][] }[] = [
  ...range.map((row) => ({ id: `row${row}`, at: range.map((col): [number, number] => [row, col]) })),
  ...range.map((col) => ({ id: `col${col}`, at: range.map((row): [number, number] => [row, col]) })),
  { id: 'down', at: range.map((i): [number, number] => [i, i]) },
  { id: 'up', at: range.map((i): [number, number] => [4 - i, i]) },
];

export function readSquares(root: ParentNode): Square[] {
  return [...root.querySelectorAll<HTMLElement>('[data-row][data-col]')].map((el) => ({
    row: Number(el.dataset.row),
    col: Number(el.dataset.col),
    key: el.dataset.key,
    free: el.dataset.free !== undefined,
  }));
}

export function judge(squares: Square[], marked: (key: string) => boolean) {
  const find = (row: number, col: number) => squares.find((s) => s.row === row && s.col === col);
  const complete: string[] = [];
  /** Fewest posts left on any line that can be finished with what is published. */
  let left = Infinity;
  for (const line of LINES) {
    const cells = line.at.map(([row, col]) => find(row, col));
    if (cells.some((cell) => !cell || (!cell.free && !cell.key))) continue;
    const missing = cells.filter((cell) => cell!.key && !marked(cell!.key)).length;
    if (missing === 0) {
      // Include the posts, so the same row counts again once new posts replaced old ones.
      complete.push(`${line.id}:${cells.map((cell) => cell!.key ?? 'free').join(',')}`);
    } else left = Math.min(left, missing);
  }
  return { complete, left };
}
