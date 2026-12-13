import { describe, expect, it } from "vitest";

import {
  activeTab,
  addTab,
  canCloseTab,
  closePane,
  closeTab,
  containsPane,
  createWorkspace,
  paneIds,
  resizeSplit,
  layoutPanes,
  moveTab,
  rollbackPane,
  setActiveTab,
  setFocusedPane,
  splitPane,
  MIN_SPLIT_RATIO,
} from "./model";

describe("workspace model", () => {
  it("nace con una pestaña y un pane enfocado", () => {
    const ws = createWorkspace("Terminal 1");
    expect(ws.tabs).toHaveLength(1);
    expect(paneIds(activeTab(ws).tree)).toEqual([activeTab(ws).focused]);
  });

  it("no permite cerrar la última pestaña", () => {
    const ws = createWorkspace("Terminal 1");
    expect(canCloseTab(ws)).toBe(false);
    expect(() => closeTab(ws, ws.tabs[0].id)).toThrow(/última pestaña/);
  });

  it("agrega una pestaña y la activa", () => {
    const ws = addTab(createWorkspace("Terminal 1"), "Terminal 2");
    expect(ws.tabs).toHaveLength(2);
    expect(ws.activeTab).toBe(ws.tabs[1].id);
  });

  it("cerrar una pestaña deja activa una vecina válida", () => {
    const base = addTab(createWorkspace("Terminal 1"), "Terminal 2");
    const ws = closeTab(base, base.activeTab);
    expect(ws.tabs).toHaveLength(1);
    expect(ws.activeTab).toBe(ws.tabs[0].id);
  });

  it("setActiveTab rechaza un id desconocido", () => {
    const ws = createWorkspace("Terminal 1");
    expect(() => setActiveTab(ws, "tab-404")).toThrow(/desconocida/);
  });

  it("mantiene exactamente un pane enfocado al cambiarlo", () => {
    const base = createWorkspace("Terminal 1");
    const ws = splitPane(base, activeTab(base).focused, "row");
    const tab = activeTab(ws);
    const panes = paneIds(tab.tree);
    expect(panes).toHaveLength(2);
    expect(panes).toContain(tab.focused);
    const moved = setFocusedPane(ws, panes[0]);
    expect(activeTab(moved).focused).toBe(panes[0]);
  });

  it("split divide el pane en dos y enfoca el nuevo", () => {
    const ws = createWorkspace("Terminal 1");
    const original = activeTab(ws).focused;
    const split = splitPane(ws, original, "column");
    const tab = activeTab(split);
    expect(paneIds(tab.tree)).toHaveLength(2);
    expect(tab.tree.kind).toBe("split");
    expect(tab.focused).not.toBe(original);
    expect(containsPane(tab.tree, original)).toBe(true);
  });

  it("setFocusedPane rechaza un pane de otra pestaña", () => {
    const ws = createWorkspace("Terminal 1");
    expect(() => setFocusedPane(ws, "pane-404")).toThrow(/desconocido/);
  });

  it("no permite cerrar el último pane de una pestaña", () => {
    const ws = createWorkspace("Terminal 1");
    expect(() => closePane(ws, activeTab(ws).focused)).toThrow(/último pane/);
  });

  it("cerrar un pane colapsa el split y reubica el foco", () => {
    const base = createWorkspace("Terminal 1");
    const ws = splitPane(base, activeTab(base).focused, "row");
    const tab = activeTab(ws);
    const [first] = paneIds(tab.tree);
    const closed = closePane(ws, tab.focused);
    const after = activeTab(closed);
    expect(paneIds(after.tree)).toEqual([first]);
    expect(after.tree.kind).toBe("leaf");
    expect(after.focused).toBe(first);
  });

  it("split rechaza un pane desconocido en vez de no hacer nada", () => {
    const ws = createWorkspace("Terminal 1");
    expect(() => splitPane(ws, "pane-404", "row")).toThrow(/desconocido/);
  });

  it("resize acota la proporción al mínimo", () => {
    const ws = createWorkspace("Terminal 1");
    const split = splitPane(ws, activeTab(ws).focused, "row", 0.5);
    const resized = resizeSplit(split, [], -1);
    const tab = activeTab(resized);
    expect(tab.tree.kind).toBe("split");
    if (tab.tree.kind === "split") expect(tab.tree.ratio).toBe(MIN_SPLIT_RATIO);
  });

  it("resize acota la proporción al máximo", () => {
    const ws = createWorkspace("Terminal 1");
    const split = splitPane(ws, activeTab(ws).focused, "row", 0.5);
    const resized = resizeSplit(split, [], 1);
    const tab = activeTab(resized);
    if (tab.tree.kind === "split") expect(tab.tree.ratio).toBe(1 - MIN_SPLIT_RATIO);
  });

  it("resize atraviesa splits anidados de la misma orientación", () => {
    const ws = createWorkspace("Terminal 1");
    const one = splitPane(ws, activeTab(ws).focused, "row", 0.5);
    const two = splitPane(one, activeTab(one).focused, "row", 0.5);
    // El split externo es la raíz ([]); el interno vive en la rama "second".
    const resized = resizeSplit(two, ["second"], 0.1);
    const tree = activeTab(resized).tree;
    const ratios: number[] = [];
    const walk = (node: typeof tree) => {
      if (node.kind === "leaf") return;
      ratios.push(node.ratio);
      walk(node.first);
      walk(node.second);
    };
    walk(tree);
    expect(ratios).toEqual([0.5, 0.6]);
  });

  it("resize solo mueve el split de la ruta indicada", () => {
    const ws = createWorkspace("Terminal 1");
    const one = splitPane(ws, activeTab(ws).focused, "row", 0.5);
    const two = splitPane(one, activeTab(one).focused, "row", 0.5);
    const resized = resizeSplit(two, [], 0.1);
    const tree = activeTab(resized).tree;
    const ratios: number[] = [];
    const walk = (node: typeof tree) => {
      if (node.kind === "leaf") return;
      ratios.push(node.ratio);
      walk(node.first);
      walk(node.second);
    };
    walk(tree);
    expect(ratios).toEqual([0.6, 0.5]);
  });

  it("resize rechaza una ruta que cae en una hoja", () => {
    const ws = createWorkspace("Terminal 1");
    const split = splitPane(ws, activeTab(ws).focused, "row", 0.5);
    expect(() => resizeSplit(split, ["first", "first"], 0.1)).toThrow(/ruta de split/);
  });

  it("abre splits anidados y cierra un pane de la rama profunda", () => {
    const ws = createWorkspace("Terminal 1");
    const root = activeTab(ws).focused;
    const one = splitPane(ws, root, "row", 0.5);
    const nestedTarget = activeTab(one).focused;
    const two = splitPane(one, nestedTarget, "column", 0.5);
    expect(paneIds(activeTab(two).tree)).toHaveLength(3);

    const closed = closePane(two, nestedTarget);
    const tab = activeTab(closed);
    expect(paneIds(tab.tree)).toHaveLength(2);
    expect(containsPane(tab.tree, nestedTarget)).toBe(false);
  });

  it("cerrar el primer hijo de un split promueve al segundo", () => {
    const ws = createWorkspace("Terminal 1");
    const first = activeTab(ws).focused;
    const split = splitPane(ws, first, "row", 0.5);
    const closed = closePane(split, first);
    const tab = activeTab(closed);
    expect(tab.tree.kind).toBe("leaf");
    if (tab.tree.kind === "leaf") expect(tab.tree.pane).not.toBe(first);
  });

  it("closePane rechaza un pane desconocido", () => {
    const ws = createWorkspace("Terminal 1");
    expect(() => closePane(ws, "pane-404")).toThrow(/desconocido/);
  });

  it("cerrar la pestaña activa del medio elige una vecina existente", () => {
    let ws = createWorkspace("Terminal 1");
    ws = addTab(ws, "Terminal 2");
    ws = addTab(ws, "Terminal 3");
    const middle = ws.tabs[1].id;
    ws = setActiveTab(ws, middle);
    const closed = closeTab(ws, middle);
    expect(closed.tabs).toHaveLength(2);
    expect(closed.tabs.some((tab) => tab.id === closed.activeTab)).toBe(true);
  });

  it("cerrar una pestaña no activa no cambia la activa", () => {
    let ws = createWorkspace("Terminal 1");
    ws = addTab(ws, "Terminal 2");
    const inactive = ws.tabs[0].id;
    const closed = closeTab(ws, inactive);
    expect(closed.activeTab).toBe(ws.activeTab);
  });

  it("closeTab rechaza un id desconocido cuando hay más de una", () => {
    const ws = addTab(createWorkspace("Terminal 1"), "Terminal 2");
    expect(() => closeTab(ws, "tab-404")).toThrow(/desconocida/);
  });

  it("rollback de un pane de split colapsa el split y conserva el otro", () => {
    const base = createWorkspace("Terminal 1");
    const split = splitPane(base, activeTab(base).focused, "row");
    const tab = activeTab(split);
    const [kept] = paneIds(tab.tree);
    const failed = tab.focused;
    const after = activeTab(rollbackPane(split, tab.id, failed));
    expect(paneIds(after.tree)).toEqual([kept]);
    expect(after.tree.kind).toBe("leaf");
    expect(after.focused).toBe(kept);
  });

  it("rollback del único pane de una pestaña elimina la pestaña", () => {
    const base = addTab(createWorkspace("Terminal 1"), "Terminal 2");
    const failedTab = activeTab(base);
    const failed = failedTab.focused;
    const after = rollbackPane(base, failedTab.id, failed);
    expect(after.tabs).toHaveLength(1);
    expect(after.activeTab).not.toBe(failedTab.id);
  });

  it("rollback nunca deja el workspace sin pestaña", () => {
    const base = createWorkspace("Terminal 1");
    const tab = activeTab(base);
    expect(rollbackPane(base, tab.id, tab.focused)).toBe(base);
  });

  it("rollback de un pane inexistente no cambia el workspace", () => {
    const base = createWorkspace("Terminal 1");
    const after = rollbackPane(base, activeTab(base).id, "pane-404");
    expect(after).toEqual(base);
  });
});

describe("moveTab", () => {
  it("mueve la pestaña una posición a la izquierda y conserva la activa", () => {
    let ws = createWorkspace("Terminal 1");
    ws = addTab(ws, "Terminal 2");
    const moved = moveTab(ws, ws.activeTab, -1);
    expect(moved.tabs.map((tab) => tab.title)).toEqual(["Terminal 2", "Terminal 1"]);
    expect(moved.activeTab).toBe(ws.activeTab);
  });

  it("no mueve fuera de rango", () => {
    const ws = createWorkspace("Terminal 1");
    expect(moveTab(ws, ws.activeTab, -1)).toBe(ws);
    expect(moveTab(ws, ws.activeTab, 1)).toBe(ws);
  });

  it("rechaza una pestaña desconocida", () => {
    expect(() => moveTab(createWorkspace("T"), "tab-404", 1)).toThrow(/desconocida/);
  });
});

describe("layoutPanes", () => {
  it("una hoja ocupa todo el área y no reporta splits", () => {
    const ws = createWorkspace("Terminal 1");
    const layout = layoutPanes(activeTab(ws).tree);
    expect(layout.panes).toHaveLength(1);
    expect(layout.panes[0].rect).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(layout.splits).toHaveLength(0);
  });

  it("un split horizontal reparte el ancho por la proporción", () => {
    const base = createWorkspace("T");
    const ws = splitPane(base, activeTab(base).focused, "row", 0.3);
    const layout = layoutPanes(activeTab(ws).tree);
    expect(layout.panes).toHaveLength(2);
    expect(layout.panes[0].rect).toEqual({ x: 0, y: 0, width: 0.3, height: 1 });
    expect(layout.panes[1].rect.x).toBeCloseTo(0.3);
    expect(layout.panes[1].rect.width).toBeCloseTo(0.7);
    expect(layout.splits).toHaveLength(1);
    expect(layout.splits[0].path).toEqual([]);
  });

  it("un split vertical reparte la altura y anida rutas", () => {
    const base = createWorkspace("T");
    const one = splitPane(base, activeTab(base).focused, "column", 0.5);
    const two = splitPane(one, activeTab(one).focused, "row", 0.5);
    const layout = layoutPanes(activeTab(two).tree);
    expect(layout.panes).toHaveLength(3);
    // Las hojas suman el área completa.
    const area = layout.panes.reduce(
      (sum, placement) => sum + placement.rect.width * placement.rect.height,
      0,
    );
    expect(area).toBeCloseTo(1);
    expect(layout.splits.map((split) => split.path)).toEqual([[], ["second"]]);
  });

  it("la posición de un pane no depende del orden de las hojas", () => {
    const base = createWorkspace("T");
    const ws = splitPane(base, activeTab(base).focused, "row", 0.5);
    const [left, right] = layoutPanes(activeTab(ws).tree).panes;
    const closingLeft = closePane(ws, left.pane);
    const layout = layoutPanes(activeTab(closingLeft).tree);
    expect(layout.panes).toHaveLength(1);
    expect(layout.panes[0].pane).toBe(right.pane);
    expect(layout.panes[0].rect).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});
