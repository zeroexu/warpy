import { useTranslation } from "react-i18next";

export function App() {
  const { t } = useTranslation();

  return (
    <div className="app">
      <aside className="app-rail" aria-label={t("app.panel.explorer")}>
        <span className="app-brand">{t("app.name")}</span>
        <span className="app-rail-hint">{t("app.panel.explorer")}</span>
      </aside>

      <main className="app-main">
        <header className="app-tabs">
          <div className="app-tab app-tab-active">
            <span className="app-dot" aria-hidden="true" />
            {t("app.panel.terminal")}
          </div>
        </header>

        <section className="app-pane">
          <h1 className="app-title">{t("app.welcome.title")}</h1>
          <p className="app-subtitle">{t("app.tagline")}</p>
          <ul className="app-points">
            <li>{t("app.welcome.local")}</li>
            <li>{t("app.welcome.notifications")}</li>
            <li>{t("app.welcome.memory")}</li>
          </ul>
        </section>
      </main>

      <footer className="app-status">
        <span>{t("app.status.ready")}</span>
        <span>{t("app.status.memoryBudget")}</span>
      </footer>
    </div>
  );
}
