import { describe, expect, it } from "vitest";

import { ScrollbackBuffer, stripAnsi } from "./scrollback";

describe("ScrollbackBuffer", () => {
  it("nunca supera el límite de líneas y conserva el orden", () => {
    const buffer = new ScrollbackBuffer(2);

    buffer.append("uno\ndos\ntres\ncuatro");

    expect(buffer.toString()).toBe("tres\ncuatro");
  });

  it("retiene la línea parcial entre chunks", () => {
    const buffer = new ScrollbackBuffer(10);

    buffer.append("ho");
    buffer.append("la\n");
    buffer.append("$ ");

    expect(buffer.toString()).toBe("hola\n$ ");
  });

  it("ignora secuencias ANSI y normaliza CRLF", () => {
    const buffer = new ScrollbackBuffer(10);

    buffer.append("\u001B[32mhola\u001B[0m\r\n");

    expect(buffer.toString()).toBe("hola\n");
  });
});

describe("stripAnsi", () => {
  it("deja texto plano cuando no hay secuencias", () => {
    expect(stripAnsi("echo hola")).toBe("echo hola");
  });
});
