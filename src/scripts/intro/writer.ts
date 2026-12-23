// Writes a script of characters (sheet.ts) on the cover as time passes: only the cells that change.
import { codeOf, drawAtlas, type Cell } from "./glyphs";
import type { Script } from "./sheet";

const WAVE = codeOf("~"), DASH = codeOf("-");

export class Writer {
  private readonly atlas: HTMLCanvasElement;
  private written = 0;
  private stirred = 0;

  constructor(private readonly pen: CanvasRenderingContext2D, private readonly cell: Cell, private readonly cols: number, private readonly origin: { x: number; y: number }, ink: string, paper: string) {
    this.atlas = drawAtlas(cell, ink, paper);
  }

  /** A character in a cell, over what was there. */
  stamp(cell: number, code: number): void {
    const { width, height } = this.cell;
    this.pen.drawImage(this.atlas, code * width, 0, width, height, this.origin.x + (cell % this.cols) * width, this.origin.y + Math.floor(cell / this.cols) * height, width, height);
  }

  /** The script up to `time`; true once all of it is written. */
  write(script: Script, time: number): boolean {
    const { cells, codes, times } = script;
    for (; this.written < cells.length && times[this.written] <= time; this.written++) this.stamp(cells[this.written], codes[this.written]);
    return this.written === cells.length;
  }

  /** The picture is late: meanwhile the water written so far stirs, a few strokes at a time. */
  stir(script: Script, time: number): void {
    this.stirred = Math.max(this.stirred, time - 100);
    for (; this.stirred < time; this.stirred += 12) {
      const i = Math.floor(Math.random() * this.written), code = script.codes[i];
      if (code === WAVE || code === DASH) this.stamp(script.cells[i], Math.random() < 0.5 ? WAVE : DASH);
    }
  }
}
