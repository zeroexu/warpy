import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";

import { MEMORY_BUDGET, clampScrollback } from "../../shared/memory";
import {
  getTerminalIpc,
  type SessionId,
  type TerminalState,
} from "../../shared/ipc/terminal";
import { ScrollbackBuffer } from "./scrollback";
import { ensureSession } from "./sessions";

const MIRROR_LINES = 400;

function readTerminalTheme() {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  return {
    background: token("--color-surface"),
    foreground: token("--color-text"),
    cursor: token("--color-accent"),
    selectionBackground: token("--color-border"),
  };
}

interface TerminalViewProps {
  /** Identidad del pane: define la sesión, que vive mientras el pane exista. */
  pane: string;
  /** La pestaña está activa; solo el pane enfocado de la pestaña activa recibe foco. */
  active: boolean;
  focused: boolean;
  onFocusPane: () => void;
  /** El núcleo rechazó la sesión (p. ej. `TooManySessions`): el workspace deshace el pane. */
  onSpawnError?: (pane: string, error: unknown) => void;
  onStateChange?: (state: TerminalState) => void;
}

/**
 * Una terminal (xterm + sesión PTY). Un pane = una instancia = una sesión.
 * La sesión vive en el registro por `pane`, no en el montaje: alternar de pestaña
 * conserva la salida y un remontaje de `StrictMode` no abre una sesión de más.
 */
export function TerminalView({
  pane,
  active,
  focused,
  onFocusPane,
  onSpawnError,
  onStateChange,
}: TerminalViewProps) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const mirrorRef = useRef(new ScrollbackBuffer(MIRROR_LINES));
  const tRef = useRef(t);
  tRef.current = t;
  const shouldFocusRef = useRef(active && focused);
  shouldFocusRef.current = active && focused;

  const [state, setState] = useState<TerminalState>("running");
  const [mirror, setMirror] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const ipc = getTerminalIpc();
    const terminal = new Terminal({
      scrollback: clampScrollback(MEMORY_BUDGET.scrollbackLines),
      cursorBlink: true,
      fontFamily: "var(--font-family-mono)",
      fontSize: 14,
      theme: readTerminalTheme(),
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(host);
    fit.fit();
    terminalRef.current = terminal;

    let disposed = false;
    let sessionId: SessionId | null = null;
    const unlisten: Array<() => void> = [];

    const dataSubscription = terminal.onData((data) => {
      if (sessionId !== null) void ipc.write(sessionId, data);
    });
    const resizeSubscription = terminal.onResize(({ cols, rows }) => {
      if (sessionId !== null) void ipc.resize(sessionId, cols, rows);
    });

    void (async () => {
      let id: SessionId;
      try {
        id = await ensureSession(pane, () => ({
          cols: terminal.cols,
          rows: terminal.rows,
        }));
      } catch (error) {
        if (!disposed) onSpawnError?.(pane, error);
        return;
      }
      // La sesión sobrevive al desmontaje (vive en el registro). Si el componente
      // ya no está, no hay a quién escribirle: el pane fue deshecho.
      if (disposed) return;
      sessionId = id;

      unlisten.push(
        await ipc.onOutput(id, (chunk) => {
          if (disposed) return;
          terminal.write(chunk, () => {
            void ipc.ack(id, new TextEncoder().encode(chunk).length);
          });
          mirrorRef.current.append(chunk);
          setMirror(mirrorRef.current.toString());
        }),
      );
      unlisten.push(
        await ipc.onState(id, (event) => {
          if (disposed) return;
          setState(event.state);
          onStateChange?.(event.state);
        }),
      );

      terminal.textarea?.setAttribute("aria-label", tRef.current("terminal.input.label"));
      if (shouldFocusRef.current) terminal.focus();
    })();

    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(host);

    return () => {
      disposed = true;
      observer.disconnect();
      dataSubscription.dispose();
      resizeSubscription.dispose();
      for (const stop of unlisten) stop();
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [pane, onSpawnError, onStateChange]);

  useEffect(() => {
    if (active && focused) terminalRef.current?.focus();
  }, [active, focused]);

  return (
    <section
      className="terminal-pane"
      aria-label={t("terminal.panel.label")}
      data-focused={(active && focused) || undefined}
    >
      <div className="terminal-toolbar">
        <span className="terminal-state" data-state={state}>
          {t(`terminal.state.${state}`)}
        </span>
      </div>

      <div
        className="terminal-viewport"
        ref={hostRef}
        onClick={onFocusPane}
        onFocusCapture={onFocusPane}
      />

      <div className="terminal-mirror" role="log" aria-label={t("terminal.output.label")}>
        {mirror}
      </div>
    </section>
  );
}
