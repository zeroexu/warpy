import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, listen } = vi.hoisted(() => ({
  invoke: vi.fn(),
  listen: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen }));

import {
  TooManySessionsError,
  createTerminalIpc,
  getTerminalIpc,
  shouldUseFakeIpc,
} from "./terminal";

describe("native terminal ipc adapter", () => {
  beforeEach(() => {
    invoke.mockReset();
    listen.mockReset();
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
  });

  it("traduce TooManySessions del núcleo a un error tipado", async () => {
    invoke.mockRejectedValueOnce({ code: "tooManySessions", detail: { max: 12 } });
    const ipc = createTerminalIpc();
    const error = await ipc.spawn({ cols: 80, rows: 24 }).catch((caught) => caught);
    expect(error).toBeInstanceOf(TooManySessionsError);
    expect(error.max).toBe(12);
  });

  it("un error desconocido conserva su mensaje", async () => {
    invoke.mockRejectedValueOnce(new Error("boom"));
    const ipc = createTerminalIpc();
    await expect(ipc.spawn({ cols: 80, rows: 24 })).rejects.toThrow("boom");
  });

  it("envía spawn con nulls para opcionales y devuelve el sessionId", async () => {
    invoke.mockResolvedValueOnce({ sessionId: 7 });
    const ipc = createTerminalIpc();
    await expect(ipc.spawn({ cols: 80, rows: 24 })).resolves.toBe(7);
    expect(invoke).toHaveBeenCalledWith("terminal_spawn", {
      cwd: null,
      cols: 80,
      rows: 24,
      shell: null,
    });
  });

  it("mapea cada operación al comando del núcleo", async () => {
    invoke.mockResolvedValue(undefined);
    const ipc = createTerminalIpc();
    await ipc.write(1, "ls");
    await ipc.resize(1, 100, 40);
    await ipc.close(1);
    await ipc.ack(1, 3);
    expect(invoke).toHaveBeenNthCalledWith(1, "terminal_write", { sessionId: 1, data: "ls" });
    expect(invoke).toHaveBeenNthCalledWith(2, "terminal_resize", {
      sessionId: 1,
      cols: 100,
      rows: 40,
    });
    expect(invoke).toHaveBeenNthCalledWith(3, "terminal_close", { sessionId: 1 });
    expect(invoke).toHaveBeenNthCalledWith(4, "terminal_ack", { sessionId: 1, bytes: 3 });
  });

  it("suscribe salida y estado a los eventos por sesión", async () => {
    const stop = vi.fn();
    listen.mockResolvedValue(stop);
    const ipc = createTerminalIpc();

    const onOutput = vi.fn();
    const onState = vi.fn();
    const stopOutput = await ipc.onOutput(5, onOutput);
    const stopState = await ipc.onState(5, onState);

    expect(listen).toHaveBeenNthCalledWith(1, "terminal://output/5", expect.any(Function));
    expect(listen).toHaveBeenNthCalledWith(2, "terminal://state/5", expect.any(Function));
    expect(stopOutput).toBe(stop);
    expect(stopState).toBe(stop);

    const outputHandler = listen.mock.calls[0][1];
    outputHandler({ payload: { data: "hola" } });
    expect(onOutput).toHaveBeenCalledWith("hola");

    const stateHandler = listen.mock.calls[1][1];
    const event = { sessionId: 5, state: "running", exitCode: null };
    stateHandler({ payload: event });
    expect(onState).toHaveBeenCalledWith(event);
  });

  it("getTerminalIpc devuelve siempre la misma instancia", () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(getTerminalIpc()).toBe(getTerminalIpc());
  });

  it("shouldUseFakeIpc respeta VITE_IPC y la ausencia de Tauri", () => {
    vi.stubGlobal("window", {});
    expect(shouldUseFakeIpc()).toBe(true);
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(shouldUseFakeIpc()).toBe(false);
  });
});
