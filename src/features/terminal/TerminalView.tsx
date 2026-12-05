import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";

import { MEMORY_BUDGET, clampScrollback } from "../../shared/memory";
import {
  createTerminalIpc,
  type SessionId,
  type TerminalIpc,
  type TerminalState,
} from "../../shared/ipc/terminal";
import { ScrollbackBuffer } from "./scrollback";

const MIRROR_LINES = 400;
const PANE_MIN_REM = 8;
const PANE_MAX_REM = 48;
const PANE_START_REM = 24;
const PANE_STEP_REM = 4;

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
  /** Cambia el contador para forzar una sesión nueva sobre el mismo pane. */
  sessionKey: number;
  focused: boolean;
  onFocusPane: () => void;
  onStateChange?: (state: TerminalState) => void;
}

/**
 * Una terminal (xterm + sesión PTY). Un pane = una instancia = una sesión.
 * El `TerminalIpc` se crea por instancia para que la sesión muera con el pane.
 */
export function TerminalView({
  sessionKey,
  focused,
  onFocusPane,
  onStateChange,
}: TerminalViewProps) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const mirrorRef = useRef(new ScrollbackBuffer(MIRROR_LINES));
  const tRef = useRef(t);
  tRef.current = t;

  const ipc = useMemo<TerminalIpc>(() => createTerminalIpc(), []);
  const [state, setState] = useState<TerminalState>("running");
  const [mirror, setMirror] = useState("");
  const [paneRem, setPaneRem] = useState(PANE_START_REM);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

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
      const id = await ipc.spawn({ cols: terminal.cols, rows: terminal.rows });
      if (disposed) {
        void ipc.close(id);
        return;
      }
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
      if (focused) terminal.focus();
    })();

    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(host);

    return () => {
      disposed = true;
      observer.disconnect();
      dataSubscription.dispose();
      resizeSubscription.dispose();
      for (const stop of unlisten) stop();
      if (sessionId !== null) void ipc.close(sessionId);
      terminal.dispose();
      terminalRef.current = null;
    };
    // `focused` no re-crea la sesión: solo el foco se reaplica en el efecto de abajo.
  }, [ipc, sessionKey]);

  useEffect(() => {
    if (focused) terminalRef.current?.focus();
  }, [focused]);

  const onResizerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setPaneRem((value) => Math.min(PANE_MAX_REM, value + PANE_STEP_REM));
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setPaneRem((value) => Math.max(PANE_MIN_REM, value - PANE_STEP_REM));
    }
  };

  return (
    <section className="terminal-pane" aria-label={t("terminal.panel.label")} data-focused={focused || undefined}>
      <div className="terminal-toolbar">
        <span className="terminal-state" data-state={state}>
          {t(`terminal.state.${state}`)}
        </span>
      </div>

      <div
        className="terminal-viewport"
        ref={hostRef}
        style={{ height: `${paneRem}rem` }}
        onClick={onFocusPane}
        onFocusCapture={onFocusPane}
      />

      <div
        role="separator"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-label={t("terminal.resize.label")}
        aria-valuemin={PANE_MIN_REM}
        aria-valuemax={PANE_MAX_REM}
        aria-valuenow={paneRem}
        className="terminal-resizer"
        onKeyDown={onResizerKeyDown}
      />

      <div className="terminal-mirror" role="log" aria-label={t("terminal.output.label")}>
        {mirror}
      </div>
    </section>
  );
}
