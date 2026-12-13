import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";

import {
  MIN_SPLIT_RATIO,
  type PaneLayout,
  type PaneRect,
  type SplitPath,
} from "./model";

const RESIZE_STEP = 0.05;

interface PaneLayerProps {
  layout: PaneLayout;
  focused: string;
  onResize: (path: SplitPath, delta: number) => void;
  /** Instancia de `TerminalView` por pane, para que el split no remonte sesiones. */
  renderLeaf: (pane: string) => React.ReactNode;
}

function rectStyle(rect: PaneRect): React.CSSProperties {
  return {
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.width * 100}%`,
    height: `${rect.height * 100}%`,
  };
}

/**
 * Panes posicionados por geometría absoluta y renderizados como lista estable. La
 * identidad de cada pane es su `PaneId` (`key`), no su lugar en el árbol: dividir o
 * colapsar un split cambia rectángulos y handles, pero no remonta los panes existentes
 * (no se pierde su scrollback). Antes se anidaba `PaneTree` y el cambio de forma
 * (hoja → split) desmontaba la vista del pane original.
 */
export function PaneLayer({ layout, focused, onResize, renderLeaf }: PaneLayerProps) {
  return (
    <div className="pane-layer">
      {layout.panes.map(({ pane, rect }) => (
        <div
          key={pane}
          className="pane-slot"
          style={rectStyle(rect)}
          data-focused={pane === focused || undefined}
        >
          {renderLeaf(pane)}
        </div>
      ))}
      {layout.splits.map((split) => (
        <SplitHandle
          key={split.path.join("/") || "root"}
          orientation={split.orientation}
          ratio={split.ratio}
          rect={split.rect}
          onResize={(delta) => onResize(split.path, delta)}
        />
      ))}
    </div>
  );
}

interface SplitHandleProps {
  orientation: "row" | "column";
  /** Proporción real del modelo; el handle es solo una vista de ella. */
  ratio: number;
  rect: PaneRect;
  onResize: (delta: number) => void;
}

function SplitHandle({ orientation, ratio, rect, onResize }: SplitHandleProps) {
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

  // El handle ocupa el borde entre los dos hijos del split, dentro del rectángulo del split.
  const style: React.CSSProperties =
    orientation === "row"
      ? {
          left: `calc(${(rect.x + rect.width * ratio) * 100}% - var(--space-1) / 2)`,
          top: `${rect.y * 100}%`,
          height: `${rect.height * 100}%`,
        }
      : {
          top: `calc(${(rect.y + rect.height * ratio) * 100}% - var(--space-1) / 2)`,
          left: `${rect.x * 100}%`,
          width: `${rect.width * 100}%`,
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
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onKeyDown={onKeyDown}
    />
  );
}
