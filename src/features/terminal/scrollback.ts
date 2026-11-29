// eslint-disable-next-line no-control-regex
const ANSI_SEQUENCE = /\u001B(?:\[[0-9;?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001B\\)|[@-Z\\-_])/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_SEQUENCE, "").replace(/\r\n?/g, "\n");
}

/**
 * Líneas retenidas para el espejo accesible del terminal.
 * Acota la memoria y descarta lo más viejo conservando el orden.
 * El scrollback de xterm tiene su propio límite (`clampScrollback`).
 */
export class ScrollbackBuffer {
  private lines: string[] = [];

  constructor(private readonly maxLines: number) {
    if (!Number.isInteger(maxLines) || maxLines < 1) {
      throw new Error("maxLines debe ser un entero positivo");
    }
  }

  append(chunk: string): void {
    const text = stripAnsi(chunk);
    if (text.length === 0) return;

    const pieces = text.split("\n");
    if (this.lines.length === 0) this.lines.push("");
    this.lines[this.lines.length - 1] += pieces[0];
    for (let index = 1; index < pieces.length; index += 1) {
      this.lines.push(pieces[index]);
    }

    const overflow = this.lines.length - this.maxLines;
    if (overflow > 0) {
      this.lines.splice(0, overflow);
    }
  }

  toString(): string {
    return this.lines.join("\n");
  }
}
