import {
  getTerminalIpc,
  type SessionId,
  type SpawnOptions,
} from "../../shared/ipc/terminal";

/**
 * Registro de sesiones por pane. Una sesión vive mientras el pane existe, no mientras
 * el componente está montado: alternar de pestaña oculta la vista pero no mata el PTY
 * (AC-3), y un remontaje de `StrictMode` reusa la misma sesión en vez de abrir otra
 * (el núcleo rechazaría la 13.ª por un efecto duplicado).
 */
const sessions = new Map<string, Promise<SessionId>>();

export function ensureSession(pane: string, options: () => SpawnOptions): Promise<SessionId> {
  const existing = sessions.get(pane);
  if (existing) return existing;

  const promise = getTerminalIpc().spawn(options());
  sessions.set(pane, promise);
  promise.catch(() => {
    if (sessions.get(pane) === promise) sessions.delete(pane);
  });
  return promise;
}

export async function releaseSession(pane: string): Promise<void> {
  const promise = sessions.get(pane);
  if (!promise) return;
  sessions.delete(pane);
  try {
    const sessionId = await promise;
    await getTerminalIpc().close(sessionId);
  } catch {
    // El spawn había fallado: no hay sesión que cerrar.
  }
}
