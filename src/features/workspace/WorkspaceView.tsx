import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { MEMORY_BUDGET } from "../../shared/memory";
import { TerminalView } from "../terminal/TerminalView";
import { PaneTree } from "./PaneTree";
import {
  activeTab,
  addTab,
  canCloseTab,
  closeTab,
  createWorkspace,
  paneIds,
  resizeSplit,
  setActiveTab,
  setFocusedPane,
  splitPane,
  type SplitPath,
  type Workspace,
} from "./model";

export type PaneError = "too_many_sessions" | null;

export function WorkspaceView() {
  const { t } = useTranslation();
  const [workspace, setWorkspace] = useState<Workspace>(() => createWorkspace(""));
  const [error, setError] = useState<PaneError>(null);
  // Un contador por pane: si cambia, la `TerminalView` de ese pane abre una sesión nueva.
  const sessionKeys = useRef(new Map<string, number>());

  const tab = activeTab(workspace);
  const totalPanes = workspace.tabs.reduce(
    (sum, current) => sum + paneIds(current.tree).length,
    0,
  );

  const canOpenAnother = totalPanes < MEMORY_BUDGET.maxSessions;

  const newTab = useCallback(() => {
    if (!canOpenAnother) {
      setError("too_many_sessions");
      return;
    }
    const index = workspace.tabs.length + 1;
    setError(null);
    setWorkspace((current) => addTab(current, t("app.panel.terminalN", { index })));
  }, [canOpenAnother, t, workspace.tabs.length]);

  const closeCurrentTab = useCallback(() => {
    if (!canCloseTab(workspace)) return;
    setError(null);
    setWorkspace((current) => closeTab(current, current.activeTab));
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

  const split = useCallback(
    (orientation: "row" | "column") => {
      if (!canOpenAnother) {
        setError("too_many_sessions");
        return;
      }
      setError(null);
      setWorkspace((current) => {
        const target = activeTab(current);
        const pane = splitPane(current, target.focused, orientation);
        const newPane = activeTab(pane).focused;
        if (!sessionKeys.current.has(newPane)) sessionKeys.current.set(newPane, 0);
        return pane;
      });
    },
    [canOpenAnother],
  );

  const resize = useCallback((path: SplitPath, delta: number) => {
    setWorkspace((current) => resizeSplit(current, path, delta));
  }, []);

  const renderLeaf = useCallback(
    (pane: string) => (
      <TerminalView
        sessionKey={sessionKeys.current.get(pane) ?? 0}
        focused={tab.focused === pane}
        onFocusPane={() => focusPane(pane)}
      />
    ),
    [focusPane, tab.focused],
  );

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

      {error === "too_many_sessions" && (
        <p className="workspace-error" role="alert">
          {t("terminal.errors.tooManySessions", { max: MEMORY_BUDGET.maxSessions })}
        </p>
      )}

      <div className="workspace-body" role="tabpanel">
        <PaneTree
          node={tab.tree}
          focused={tab.focused}
          path={[]}
          onFocusPane={focusPane}
          onResize={resize}
          renderLeaf={renderLeaf}
        />
      </div>
    </div>
  );
}
