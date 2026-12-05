import { useTranslation } from "react-i18next";

import { WorkspaceView } from "../features/workspace/WorkspaceView";

export function App() {
  const { t } = useTranslation();

  return (
    <div className="app">
      <aside className="app-rail" aria-label={t("app.panel.explorer")}>
        <span className="app-brand">{t("app.name")}</span>
        <span className="app-rail-hint">{t("app.panel.explorer")}</span>
      </aside>

      <main className="app-main">
        <WorkspaceView />
      </main>

      <footer className="app-status">
        <span>{t("app.status.ready")}</span>
        <span>{t("app.status.memoryBudget")}</span>
      </footer>
    </div>
  );
}
