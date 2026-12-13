import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { TooManySessionsError } from "../../shared/ipc/terminal";
import { TerminalView } from "../terminal/TerminalView";
import { releaseSession } from "../terminal/sessions";
import { PaneLayer } from "./PaneLayer";
import {
  activeTab,
  addTab,
  canCloseTab,
  closePane,
  closeTab,
  containsPane,
  createWorkspace,
  layoutPanes,
  moveTab,
  paneIds,
  resizeSplit,
  rollbackPane,
  setActiveTab,
  setFocusedPane,
  splitPane,
  type SplitPath,
  type Workspace,
} from "./model";

export type PaneError = { max: number } | null;

export function WorkspaceView() {
  const { t } = useTranslation();
  const firstTitle = t("app.panel.terminalN", { index: 1 });
  const [workspace, setWorkspace] = useState<Workspace>(() => createWorkspace(firstTitle));
  const [error, setError] = useState<PaneError>(null);

  const newTab = useCallback(() => {
    // El límite lo impone el núcleo: la UI intenta abrir y deshace si la rechaza.
    setError(null);
    setWorkspace((current) =>
      addTab(
        current,
        // Título estable por pestaña: el mayor índice usado + 1. El conteo se repetiría
        // al cerrar una del medio; el título no puede depender de la posición (AC-9).
        t("app.panel.terminalN", {
          index: current.tabs.reduce((max, tab) => {
            const match = /(\d+)\s*$/.exec(tab.title);
            return match ? Math.max(max, Number(match[1])) : max;
          }, 0) + 1,
        }),
      ),
    );
  }, [t]);

  const closeCurrentTab = useCallback(() => {
    if (!canCloseTab(workspace)) return;
    const panes = paneIds(activeTab(workspace).tree);
    setError(null);
    setWorkspace((current) => closeTab(current, current.activeTab));
    for (const pane of panes) void releaseSession(pane);
  }, [workspace]);

  const selectTab = useCallback((tabId: string) => {
    setError(null);
    setWorkspace((current) => setActiveTab(current, tabId));
  }, []);

  const reorderActiveTab = useCallback((offset: number) => {
    setWorkspace((current) => moveTab(current, current.activeTab, offset));
  }, []);

  /**
   * Reordenar pestañas es un atajo **global**: se escucha en captura sobre la ventana para
   * tomar la tecla antes que xterm. Un listener en el botón de la pestaña no alcanza: con el
   * foco en la terminal, `Alt+←` la escribía como secuencia de escape en la sesión.
   * `Alt+←`/`Alt+→` es el atajo aprobado en AC-9; `Ctrl+Shift+PageUp/PageDown` queda como
   * alias de terminales. Ambos usan `preventDefault` para que xterm no reciba el escape.
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const altArrow =
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight");
      const terminalAlias =
        event.ctrlKey &&
        event.shiftKey &&
        (event.key === "PageUp" || event.key === "PageDown");
      if (!altArrow && !terminalAlias) return;

      event.preventDefault();
      event.stopPropagation();
      const backwards = event.key === "ArrowLeft" || event.key === "PageUp";
      reorderActiveTab(backwards ? -1 : 1);
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [reorderActiveTab]);

  const focusPane = useCallback((pane: string) => {
    setWorkspace((current) => {
      if (activeTab(current).focused === pane) return current;
      return setFocusedPane(current, pane);
    });
  }, []);

  /** Cierra un pane individual y libera solo su sesión (las demás siguen vivas). */
  const closeSinglePane = useCallback((pane: string) => {
    setWorkspace((current) => {
      if (paneIds(activeTab(current).tree).length <= 1) return current;
      return closePane(current, pane);
    });
    void releaseSession(pane);
  }, []);

  /**
   * Un pane que no pudo abrir sesión se deshace (el núcleo lo rechazó): no queda un
   * pane fantasma. El error se muestra solo si el núcleo dijo `TooManySessions`.
   */
  const handleSpawnError = useCallback((pane: string, spawnError: unknown) => {
    void releaseSession(pane);
    if (spawnError instanceof TooManySessionsError) {
      setError({ max: spawnError.max });
    }
    setWorkspace((current) => {
      const owner = current.tabs.find((candidate) => containsPane(candidate.tree, pane));
      if (!owner) return current;
      return rollbackPane(current, owner.id, pane);
    });
  }, []);

  const split = useCallback((orientation: "row" | "column") => {
    setError(null);
    setWorkspace((current) => splitPane(current, activeTab(current).focused, orientation));
  }, []);

  const resize = useCallback((path: SplitPath, delta: number) => {
    setWorkspace((current) => resizeSplit(current, path, delta));
  }, []);

  const tabs = useMemo(
    () =>
      workspace.tabs.map((current) => ({
        id: current.id,
        // El título se fijó al crear la pestaña; no se deriva de la posición, así reordenar
        // no la rebautiza ni duplica nombres (AC-9).
        title: current.title,
        active: current.id === workspace.activeTab,
        singlePane: paneIds(current.tree).length === 1,
      })),
    [workspace.tabs, workspace.activeTab],
  );

  const activeSinglePane = tabs.find((current) => current.active)?.singlePane ?? true;

  return (
    <div className="workspace">
      <header className="app-tabs">
        <div className="app-tablist" role="tablist" aria-label={t("app.tabs.label")}>
          {tabs.map((current) => (
            <button
              key={current.id}
              type="button"
              role="tab"
              aria-selected={current.active}
              className={`app-tab${current.active ? " app-tab-active" : ""}`}
              onClick={() => selectTab(current.id)}
            >
              <span className="app-dot" aria-hidden="true" />
              {current.title}
            </button>
          ))}
        </div>
        <div className="app-tab-actions">
          <button
            type="button"
            className="app-tab-action"
            aria-label={t("app.tabs.new")}
            onClick={newTab}
          >
            +
          </button>
          <button
            type="button"
            className="app-tab-action"
            aria-label={t("app.tabs.close")}
            onClick={closeCurrentTab}
            disabled={!canCloseTab(workspace)}
          >
            ×
          </button>
          <button
            type="button"
            className="app-tab-action"
            aria-label={t("terminal.pane.close")}
            onClick={() => closeSinglePane(activeTab(workspace).focused)}
            disabled={activeSinglePane}
          >
            ⊟
          </button>
          <button
            type="button"
            className="app-tab-action"
            aria-label={t("terminal.split.horizontal")}
            onClick={() => split("row")}
          >
            ⇥
          </button>
          <button
            type="button"
            className="app-tab-action"
            aria-label={t("terminal.split.vertical")}
            onClick={() => split("column")}
          >
            ⇩
          </button>
        </div>
      </header>

      {error !== null && (
        <p className="workspace-error" role="alert">
          {t("terminal.errors.tooManySessions", { max: error.max })}
        </p>
      )}

      <div className="workspace-body">
        {workspace.tabs.map((current) => {
          const isActive = current.id === workspace.activeTab;
          return (
            <div
              key={current.id}
              className="workspace-pane-layer"
              data-active={isActive || undefined}
              role={isActive ? "tabpanel" : undefined}
              aria-hidden={isActive ? undefined : true}
            >
              <PaneLayer
                layout={layoutPanes(current.tree)}
                focused={current.focused}
                onResize={resize}
                renderLeaf={(pane) => (
                  <TerminalView
                    key={pane}
                    pane={pane}
                    active={isActive}
                    focused={current.focused === pane}
                    onFocusPane={() => focusPane(pane)}
                    onSpawnError={handleSpawnError}
                  />
                )}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
