import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import { MEMORY_BUDGET } from "../memory";

export type SessionId = number;
export type TerminalState = "running" | "waiting_input" | "done" | "error";

/**
 * El núcleo rechazó la sesión por límite (`TooManySessions`). La UI no cuenta
 * sesiones por su cuenta: intenta abrir y muestra este error tal cual.
 */
export class TooManySessionsError extends Error {
  constructor(readonly max: number) {
    super(`demasiadas sesiones: máximo ${max}`);
    this.name = "TooManySessionsError";
  }
}

export interface SpawnOptions {
  cwd?: string;
  cols: number;
  rows: number;
  shell?: string;
}

export interface StateEvent {
  sessionId: SessionId;
  state: TerminalState;
  exitCode: number | null;
}

export type OutputListener = (chunk: string) => void;
export type StateListener = (event: StateEvent) => void;

/**
 * Único borde entre la UI y el núcleo Rust (`ARCHITECTURE.md` §4).
 * En modo fake (journeys) se sustituye por un PTY simulado.
 */
export interface TerminalIpc {
  spawn(options: SpawnOptions): Promise<SessionId>;
  write(sessionId: SessionId, data: string): Promise<void>;
  resize(sessionId: SessionId, cols: number, rows: number): Promise<void>;
  close(sessionId: SessionId): Promise<void>;
  ack(sessionId: SessionId, bytes: number): Promise<void>;
  onOutput(sessionId: SessionId, listener: OutputListener): Promise<UnlistenFn>;
  onState(sessionId: SessionId, listener: StateListener): Promise<UnlistenFn>;
}

export function shouldUseFakeIpc(): boolean {
  if (import.meta.env.VITE_IPC === "fake") return true;
  if (typeof window === "undefined") return false;
  return !("__TAURI_INTERNALS__" in window);
}

/** Traduce el `CommandError` serializado (`CONVENTIONS/tauri.md` §3) a un error tipado. */
function translateCommandError(error: unknown): Error {
  const payload = error as { code?: unknown; detail?: { max?: unknown } } | null;
  if (payload?.code === "tooManySessions") {
    const max = typeof payload.detail?.max === "number" ? payload.detail.max : 0;
    return new TooManySessionsError(max);
  }
  return error instanceof Error ? error : new Error(String(error));
}

function createNativeIpc(): TerminalIpc {
  return {
    async spawn(options) {
      try {
        const response = await invoke<{ sessionId: SessionId }>("terminal_spawn", {
          cwd: options.cwd ?? null,
          cols: options.cols,
          rows: options.rows,
          shell: options.shell ?? null,
        });
        return response.sessionId;
      } catch (error) {
        throw translateCommandError(error);
      }
    },
    async write(sessionId, data) {
      await invoke("terminal_write", { sessionId, data });
    },
    async resize(sessionId, cols, rows) {
      await invoke("terminal_resize", { sessionId, cols, rows });
    },
    async close(sessionId) {
      await invoke("terminal_close", { sessionId });
    },
    async ack(sessionId, bytes) {
      await invoke("terminal_ack", { sessionId, bytes });
    },
    onOutput(sessionId, listener) {
      return listen<{ data: string }>(`terminal://output/${sessionId}`, (event) =>
        listener(event.payload.data),
      );
    },
    onState(sessionId, listener) {
      return listen<StateEvent>(`terminal://state/${sessionId}`, (event) =>
        listener(event.payload),
      );
    },
  };
}

export function createTerminalIpc(): TerminalIpc {
  if (shouldUseFakeIpc()) {
    return createFakeTerminalIpc();
  }
  return createNativeIpc();
}

let sharedIpc: TerminalIpc | null = null;

/**
 * Instancia única del borde IPC. Las sesiones viven en un solo registro: si la UI y
 * cada terminal usaran adaptadores distintos, un `spawn` de la UI no existiría para el
 * `onOutput` del terminal (en el doble fake, cada adaptador tiene su propio mapa).
 */
export function getTerminalIpc(): TerminalIpc {
  sharedIpc ??= createTerminalIpc();
  return sharedIpc;
}

/** PTY simulado para journeys: resuelve `echo`, `exit` y el eco de línea. */
export function createFakeTerminalIpc(): TerminalIpc {
  const sessions = new Map<SessionId, FakeSession>();
  let nextId = 0;

  const requireSession = (sessionId: SessionId): FakeSession => {
    const session = sessions.get(sessionId);
    if (!session) throw new Error(`sesión desconocida: ${sessionId}`);
    return session;
  };

  return {
    async spawn() {
      if (sessions.size >= MEMORY_BUDGET.maxSessions) {
        throw new TooManySessionsError(MEMORY_BUDGET.maxSessions);
      }
      nextId += 1;
      sessions.set(nextId, new FakeSession(nextId));
      return nextId;
    },
    async write(sessionId, data) {
      requireSession(sessionId).write(data);
    },
    async resize() {},
    async close(sessionId) {
      sessions.delete(sessionId);
    },
    async ack() {},
    async onOutput(sessionId, listener) {
      return requireSession(sessionId).onOutput(listener);
    },
    async onState(sessionId, listener) {
      return requireSession(sessionId).onState(listener);
    },
  };
}

const PROMPT = "warpy$ ";

class FakeSession {
  private outputs = new Set<OutputListener>();
  private states = new Set<StateListener>();
  private line = "";
  private started = false;

  constructor(private readonly sessionId: SessionId) {}

  onOutput(listener: OutputListener): UnlistenFn {
    this.outputs.add(listener);
    if (!this.started) {
      this.started = true;
      queueMicrotask(() => this.emit(PROMPT));
    }
    return () => this.outputs.delete(listener);
  }

  onState(listener: StateListener): UnlistenFn {
    this.states.add(listener);
    return () => this.states.delete(listener);
  }

  write(data: string) {
    for (const char of data) this.feed(char);
  }

  private feed(char: string) {
    if (char === "\r" || char === "\n") {
      this.emit("\r\n");
      const line = this.line;
      this.line = "";
      this.run(line);
      return;
    }
    if (char === "\u007f") {
      if (this.line.length > 0) {
        this.line = this.line.slice(0, -1);
        this.emit("\b \b");
      }
      return;
    }
    this.line += char;
    this.emit(char);
  }

  private run(line: string) {
    const command = line.trim();
    if (command === "exit" || command === "exit 0") {
      this.emit("exit 0\r\n");
      this.emitState("done", 0);
      return;
    }
    if (command.startsWith("echo ")) {
      this.emit(`${command.slice("echo ".length)}\r\n`);
    } else if (command.length > 0) {
      this.emit(`sh: ${command}: command not found\r\n`);
    }
    this.emit(PROMPT);
  }

  private emit(chunk: string) {
    for (const listener of this.outputs) listener(chunk);
  }

  private emitState(state: TerminalState, exitCode: number | null) {
    const event: StateEvent = { sessionId: this.sessionId, state, exitCode };
    for (const listener of this.states) listener(event);
  }
}
