/**
 * Modelo puro del workspace: pestañas, panes y foco.
 *
 * Sin React y sin IPC: la UI lo consume y los journeys lo operan a través de ella.
 * Invariantes (AC-1):
 * - siempre existe al menos una pestaña;
 * - siempre hay exactamente un pane enfocado dentro de la pestaña activa;
 * - cada pane tiene su propia sesión (el id se asigna al montar, no acá).
 */

export type PaneId = string;
export type TabId = string;

/** Un nodo del árbol de panes: hoja = terminal, rama = split. */
export type PaneNode =
  | { kind: "leaf"; pane: PaneId }
  | {
      kind: "split";
      orientation: "row" | "column";
      /** Proporción del primer hijo, 0 < ratio < 1. */
      ratio: number;
      first: PaneNode;
      second: PaneNode;
    };

export interface Tab {
  id: TabId;
  title: string;
  tree: PaneNode;
  focused: PaneId;
}

export interface Workspace {
  tabs: Tab[];
  activeTab: TabId;
}

export const MIN_SPLIT_RATIO = 0.2;
export const SPLIT_STEP = 0.05;

let counter = 0;

function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function createLeafPane(): PaneId {
  return nextId("pane");
}

export function createWorkspace(title: string, pane = createLeafPane()): Workspace {
  const tab: Tab = {
    id: nextId("tab"),
    title,
    tree: { kind: "leaf", pane },
    focused: pane,
  };
  return { tabs: [tab], activeTab: tab.id };
}

export function activeTab(workspace: Workspace): Tab {
  const tab = workspace.tabs.find((candidate) => candidate.id === workspace.activeTab);
  if (!tab) throw new Error("workspace sin pestaña activa");
  return tab;
}

export function canCloseTab(workspace: Workspace): boolean {
  return workspace.tabs.length > 1;
}

/** Agrega una pestaña al final y la activa. */
export function addTab(workspace: Workspace, title: string, pane = createLeafPane()): Workspace {
  const tab: Tab = {
    id: nextId("tab"),
    title,
    tree: { kind: "leaf", pane },
    focused: pane,
  };
  return { tabs: [...workspace.tabs, tab], activeTab: tab.id };
}

/** Rechaza cerrar la última pestaña: como mínimo queda una. */
export function closeTab(workspace: Workspace, tabId: TabId): Workspace {
  if (!canCloseTab(workspace)) {
    throw new Error("no se puede cerrar la última pestaña");
  }
  const index = workspace.tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0) throw new Error(`pestaña desconocida: ${tabId}`);
  const tabs = workspace.tabs.filter((tab) => tab.id !== tabId);
  const activeTabId =
    workspace.activeTab === tabId ? tabs[Math.max(0, index - 1)].id : workspace.activeTab;
  return { tabs, activeTab: activeTabId };
}

export function setActiveTab(workspace: Workspace, tabId: TabId): Workspace {
  if (!workspace.tabs.some((tab) => tab.id === tabId)) {
    throw new Error(`pestaña desconocida: ${tabId}`);
  }
  return { ...workspace, activeTab: tabId };
}

/**
 * Reordena una pestaña `offset` posiciones (negativo a la izquierda). La pestaña activa
 * no cambia de identidad: solo cambia de lugar. Fuera de rango, no mueve.
 */
export function moveTab(workspace: Workspace, tabId: TabId, offset: number): Workspace {
  const index = workspace.tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0) throw new Error(`pestaña desconocida: ${tabId}`);
  const target = Math.min(workspace.tabs.length - 1, Math.max(0, index + offset));
  if (target === index) return workspace;
  const tabs = [...workspace.tabs];
  const [moved] = tabs.splice(index, 1);
  tabs.splice(target, 0, moved);
  return { ...workspace, tabs };
}

export function setFocusedPane(workspace: Workspace, pane: PaneId): Workspace {
  return updateTab(workspace, workspace.activeTab, (tab) => {
    if (!containsPane(tab.tree, pane)) throw new Error(`pane desconocido: ${pane}`);
    return { ...tab, focused: pane };
  });
}

function updateTab(
  workspace: Workspace,
  tabId: TabId,
  update: (tab: Tab) => Tab,
): Workspace {
  let found = false;
  const tabs = workspace.tabs.map((tab) => {
    if (tab.id !== tabId) return tab;
    found = true;
    return update(tab);
  });
  if (!found) throw new Error(`pestaña desconocida: ${tabId}`);
  return { ...workspace, tabs };
}

export function containsPane(node: PaneNode, pane: PaneId): boolean {
  if (node.kind === "leaf") return node.pane === pane;
  return containsPane(node.first, pane) || containsPane(node.second, pane);
}

export function paneIds(node: PaneNode): PaneId[] {
  if (node.kind === "leaf") return [node.pane];
  return [...paneIds(node.first), ...paneIds(node.second)];
}

/** Divide el pane enfocado en dos; el foco pasa al pane nuevo. */
export function splitPane(
  workspace: Workspace,
  pane: PaneId,
  orientation: "row" | "column",
  ratio = 0.5,
  newPane = createLeafPane(),
): Workspace {
  const clamped = Math.min(1 - MIN_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, ratio));
  return updateTab(workspace, workspace.activeTab, (tab) => {
    if (!containsPane(tab.tree, pane)) throw new Error(`pane desconocido: ${pane}`);
    return {
      ...tab,
      tree: replaceLeaf(tab.tree, pane, (leaf) => ({
        kind: "split",
        orientation,
        ratio: clamped,
        first: leaf,
        second: { kind: "leaf", pane: newPane },
      })),
      focused: newPane,
    };
  });
}

function replaceLeaf(
  node: PaneNode,
  pane: PaneId,
  replace: (leaf: Extract<PaneNode, { kind: "leaf" }>) => PaneNode,
): PaneNode {
  if (node.kind === "leaf") return node.pane === pane ? replace(node) : node;
  return {
    ...node,
    first: replaceLeaf(node.first, pane, replace),
    second: replaceLeaf(node.second, pane, replace),
  };
}

/** Cierra un pane; si era el último de la pestaña, no hace nada. */
export function closePane(workspace: Workspace, pane: PaneId): Workspace {
  return updateTab(workspace, workspace.activeTab, (tab) => {
    if (!containsPane(tab.tree, pane)) throw new Error(`pane desconocido: ${pane}`);
    if (paneIds(tab.tree).length <= 1) {
      throw new Error("no se puede cerrar el último pane de la pestaña");
    }
    const tree = removeLeaf(tab.tree, pane);
    if (!tree) throw new Error(`pane desconocido: ${pane}`);
    const focused = containsPane(tree, tab.focused) ? tab.focused : paneIds(tree)[0];
    return { ...tab, tree, focused };
  });
}

function removeLeaf(node: PaneNode, pane: PaneId): PaneNode | null {
  if (node.kind === "leaf") return node.pane === pane ? null : node;
  const first = removeLeaf(node.first, pane);
  const second = removeLeaf(node.second, pane);
  if (!first && !second) return null;
  if (!first) return second;
  if (!second) return first;
  return { ...node, first, second };
}

/**
 * Deshace un pane que no pudo abrir sesión (por ejemplo, el núcleo rechazó por
 * `TooManySessions`). Un pane recién creado por un split colapsa el split; el pane
 * único de una pestaña nueva elimina la pestaña. Nunca deja la app sin pestaña.
 */
export function rollbackPane(workspace: Workspace, tabId: TabId, pane: PaneId): Workspace {
  const tab = workspace.tabs.find((candidate) => candidate.id === tabId);
  if (!tab || !containsPane(tab.tree, pane)) return workspace;
  if (paneIds(tab.tree).length > 1) {
    return closePane({ ...workspace, activeTab: tabId }, pane);
  }
  if (!canCloseTab(workspace)) return workspace;
  return closeTab(workspace, tabId);
}

/** Ruta del split dentro del árbol: cada paso entra al hijo `first` o `second`. */
export type SplitPath = ReadonlyArray<"first" | "second">;

/** Rectángulo en fracciones del área del pane: `x`/`y` desde la esquina, `width`/`height` 0..1. */
export interface PaneRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanePlacement {
  pane: PaneId;
  rect: PaneRect;
}

export interface SplitPlacement {
  path: SplitPath;
  orientation: "row" | "column";
  ratio: number;
  /** Rectángulo del split completo; el handle se ubica en el borde según `ratio`. */
  rect: PaneRect;
}

export interface PaneLayout {
  panes: PanePlacement[];
  splits: SplitPlacement[];
}

/**
 * Aplana el árbol a posiciones absolutas. La UI renderiza los panes como una **lista
 * estable** (una entrada por pane, misma identidad React) posicionada por estos
 * rectángulos, en vez de anidar componentes por la forma del árbol: así dividir o colapsar
 * un split no remonta la vista de los panes que ya existían (no se pierde el scrollback).
 */
export function layoutPanes(
  node: PaneNode,
  rect: PaneRect = { x: 0, y: 0, width: 1, height: 1 },
  path: SplitPath = [],
  acc: PaneLayout = { panes: [], splits: [] },
): PaneLayout {
  if (node.kind === "leaf") {
    acc.panes.push({ pane: node.pane, rect });
    return acc;
  }

  acc.splits.push({ path, orientation: node.orientation, ratio: node.ratio, rect });

  if (node.orientation === "row") {
    const firstWidth = rect.width * node.ratio;
    layoutPanes(
      node.first,
      { x: rect.x, y: rect.y, width: firstWidth, height: rect.height },
      [...path, "first"],
      acc,
    );
    layoutPanes(
      node.second,
      { x: rect.x + firstWidth, y: rect.y, width: rect.width - firstWidth, height: rect.height },
      [...path, "second"],
      acc,
    );
  } else {
    const firstHeight = rect.height * node.ratio;
    layoutPanes(
      node.first,
      { x: rect.x, y: rect.y, width: rect.width, height: firstHeight },
      [...path, "first"],
      acc,
    );
    layoutPanes(
      node.second,
      { x: rect.x, y: rect.y + firstHeight, width: rect.width, height: rect.height - firstHeight },
      [...path, "second"],
      acc,
    );
  }

  return acc;
}

/**
 * Ajusta la proporción del split identificado por `path` (no "el primero que coincida":
 * con splits anidados eso movería el handle equivocado).
 */
export function resizeSplit(workspace: Workspace, path: SplitPath, delta: number): Workspace {
  return updateTab(workspace, workspace.activeTab, (tab) => ({
    ...tab,
    tree: nudgeSplitAt(tab.tree, path, delta, 0),
  }));
}

function nudgeSplitAt(
  node: PaneNode,
  path: SplitPath,
  delta: number,
  depth: number,
): PaneNode {
  if (node.kind === "leaf") throw new Error("ruta de split inválida");
  if (depth === path.length) {
    const ratio = Math.min(
      1 - MIN_SPLIT_RATIO,
      Math.max(MIN_SPLIT_RATIO, node.ratio + delta),
    );
    return { ...node, ratio };
  }
  const step = path[depth];
  return {
    ...node,
    [step]: nudgeSplitAt(node[step], path, delta, depth + 1),
  };
}
