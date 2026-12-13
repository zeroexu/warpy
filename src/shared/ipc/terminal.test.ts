import { describe, expect, it } from "vitest";

import { MEMORY_BUDGET } from "../memory";
import {
  TooManySessionsError,
  createFakeTerminalIpc,
  type StateEvent,
  type TerminalState,
} from "./terminal";

const options = { cols: 80, rows: 24 };

async function collectOutput(ipc: ReturnType<typeof createFakeTerminalIpc>, id: number) {
  const chunks: string[] = [];
  const stop = await ipc.onOutput(id, (chunk) => chunks.push(chunk));
  return { text: () => chunks.join(""), stop };
}

describe("fake terminal ipc", () => {
  it("rechaza la sesión maxSessions+1 con TooManySessions", async () => {
    const ipc = createFakeTerminalIpc();
    for (let index = 0; index < MEMORY_BUDGET.maxSessions; index += 1) {
      await ipc.spawn(options);
    }
    await expect(ipc.spawn(options)).rejects.toBeInstanceOf(TooManySessionsError);
    await expect(ipc.spawn(options)).rejects.toMatchObject({ max: MEMORY_BUDGET.maxSessions });
  });

  it("cerrar una sesión libera el slot", async () => {
    const ipc = createFakeTerminalIpc();
    const first = await ipc.spawn(options);
    for (let index = 1; index < MEMORY_BUDGET.maxSessions; index += 1) {
      await ipc.spawn(options);
    }
    await expect(ipc.spawn(options)).rejects.toBeInstanceOf(TooManySessionsError);
    await ipc.close(first);
    await expect(ipc.spawn(options)).resolves.toEqual(expect.any(Number));
  });

  it("provee el prompt al suscribirse y resuelve echo con eco", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    const output = await collectOutput(ipc, id);
    await Promise.resolve();
    await ipc.write(id, "echo hola\r");
    expect(output.text()).toContain("echo hola");
    expect(output.text()).toContain("\r\nhola\r\n");
    expect(output.text()).toContain("warpy$ ");
    output.stop();
  });

  it("reporta un comando desconocido como error del shell", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    const output = await collectOutput(ipc, id);
    await ipc.write(id, "loquesea\r");
    expect(output.text()).toContain("command not found");
    output.stop();
  });

  it("borra el último carácter con backspace sin ejecutarlo", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    const output = await collectOutput(ipc, id);
    await ipc.write(id, "echo x\u007f\r");
    // `\b \b` es el eco del borrado; la línea enviada quedó en "echo " (sin `x`).
    expect(output.text()).toContain("echo x\b \b");
    expect(output.text()).not.toContain("\r\nx\r\n");
    output.stop();
  });

  it("exit termina la sesión con estado done y código 0", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    const states: StateEvent[] = [];
    const stop = await ipc.onState(id, (event) => states.push(event));
    await ipc.write(id, "exit\r");
    expect(states).toEqual([{ sessionId: id, state: "done", exitCode: 0 }]);
    stop();
  });

  it("resize y ack no fallan; una sesión desconocida sí", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    await expect(ipc.resize(id, 100, 40)).resolves.toBeUndefined();
    await expect(ipc.ack(id, 10)).resolves.toBeUndefined();
    await expect(ipc.write(999, "x")).rejects.toThrow(/desconocida/);
    await expect(ipc.onOutput(999, () => {})).rejects.toThrow(/desconocida/);
    await expect(ipc.onState(999, () => {})).rejects.toThrow(/desconocida/);
  });

  it("el listener de estado deja de recibir tras desuscribirse", async () => {
    const ipc = createFakeTerminalIpc();
    const id = await ipc.spawn(options);
    const states: TerminalState[] = [];
    const stop = await ipc.onState(id, (event) => states.push(event.state));
    stop();
    await ipc.write(id, "exit\r");
    expect(states).toEqual([]);
  });

  it("TooManySessionsError expone el máximo y un nombre estable", () => {
    const error = new TooManySessionsError(12);
    expect(error.max).toBe(12);
    expect(error.name).toBe("TooManySessionsError");
    expect(error).toBeInstanceOf(Error);
  });
});
