import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { TooManySessionsError } from "../../shared/ipc/terminal";
import { TerminalView } from "../terminal/TerminalView";
import { releaseSession } from "../terminal/sessions";
import { PaneTree } from "./PaneTree";
import {
  activeTab,
  addTab,
  canCloseTab,
  closeTab,
  containsPane,
  createWorkspace,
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
  const [workspace, setWorkspace] = useState<Workspace>(() => createWorkspace(""));
  const [error, setError] = useState<PaneError>(null);

  const newTab = useCallback(() => {
    // El límite lo impone el núcleo: la UI intenta abrir y deshace si la rechaza.
    setError(null);
    setWorkspace((current) =>
      addTab(current, t("app.panel.terminalN", { index: current.tabs.length + 1 })),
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

  const focusPane = useCallback((pane: string) => {
    setWorkspace((current) => {
      if (activeTab(current).focused === pane) return current;
      return setFocusedPane(current, pane);
    });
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
      workspace.tabs.map((current, index) => ({
        id: current.id,
        title: current.title || t("app.panel.terminalN", { index: index + 1 }),
        active: current.id === workspace.activeTab,
      })),
    [workspace.tabs, workspace.activeTab, t],
  );

  return (
    <div className="workspace">
      <header className="app-tabs" role="tablist" aria-label={t("app.tabs.label")}>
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
        <div className="app-tabs-spacer" />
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
              <PaneTree
                node={current.tree}
                focused={current.focused}
                path={[]}
                onFocusPane={focusPane}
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
