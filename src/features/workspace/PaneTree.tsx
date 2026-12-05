import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";

import { MIN_SPLIT_RATIO, type PaneNode, type PaneId, type SplitPath } from "./model";

const RESIZE_STEP = 0.05;

interface PaneTreeProps {
  node: PaneNode;
  focused: PaneId;
  path: SplitPath;
  onFocusPane: (pane: PaneId) => void;
  onResize: (path: SplitPath, delta: number) => void;
  /** Instancia de `TerminalView` por pane, para que el split no remonte sesiones. */
  renderLeaf: (pane: PaneId) => React.ReactNode;
}

export function PaneTree({ node, focused, path, onFocusPane, onResize, renderLeaf }: PaneTreeProps) {
  if (node.kind === "leaf") {
    return <div className="pane-tree-leaf">{renderLeaf(node.pane)}</div>;
  }

  const { orientation, ratio } = node;
  const firstStyle =
    orientation === "row" ? { width: `${ratio * 100}%` } : { height: `${ratio * 100}%` };

  return (
    <div className={`pane-tree pane-tree-${orientation}`}>
      <div className="pane-tree-first" style={firstStyle}>
        <PaneTree
          node={node.first}
          focused={focused}
          path={[...path, "first"]}
          onFocusPane={onFocusPane}
          onResize={onResize}
          renderLeaf={renderLeaf}
        />
      </div>
      <SplitHandle
        orientation={orientation}
        ratio={ratio}
        onResize={(delta) => onResize(path, delta)}
      />
      <div className="pane-tree-second">
        <PaneTree
          node={node.second}
          focused={focused}
          path={[...path, "second"]}
          onFocusPane={onFocusPane}
          onResize={onResize}
          renderLeaf={renderLeaf}
        />
      </div>
    </div>
  );
}

interface SplitHandleProps {
  orientation: "row" | "column";
  /** Proporción real del modelo; el handle es solo una vista de ella. */
  ratio: number;
  onResize: (delta: number) => void;
}

function SplitHandle({ orientation, ratio, onResize }: SplitHandleProps) {
  const { t } = useTranslation();
  const drag = useRef<{ start: number; size: number } | null>(null);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      const parent = target.parentElement?.getBoundingClientRect();
      drag.current = {
        start: orientation === "row" ? event.clientX : event.clientY,
        size: orientation === "row" ? (parent?.width ?? 1) : (parent?.height ?? 1),
      };
    },
    [orientation],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const current = drag.current;
      if (!current) return;
      const delta = (orientation === "row" ? event.clientX : event.clientY) - current.start;
      onResize(delta / current.size);
      drag.current = { ...current, start: orientation === "row" ? event.clientX : event.clientY };
    },
    [onResize, orientation],
  );

  const stopDrag = useCallback(() => {
    drag.current = null;
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const decrease = orientation === "row" ? "ArrowLeft" : "ArrowUp";
    const increase = orientation === "row" ? "ArrowRight" : "ArrowDown";
    if (event.key === decrease) {
      event.preventDefault();
      onResize(-RESIZE_STEP);
    }
    if (event.key === increase) {
      event.preventDefault();
      onResize(RESIZE_STEP);
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={orientation === "row" ? "vertical" : "horizontal"}
      aria-label={t("terminal.split.label")}
      aria-valuemin={Math.round(MIN_SPLIT_RATIO * 100)}
      aria-valuemax={Math.round((1 - MIN_SPLIT_RATIO) * 100)}
      aria-valuenow={Math.round(ratio * 100)}
      className={`pane-split-handle pane-split-handle-${orientation}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onKeyDown={onKeyDown}
    />
  );
}
