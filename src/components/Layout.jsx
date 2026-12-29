import { MOCKS_ENABLED } from "../services/httpClient.js";

const NAV_ITEMS = [
  { id: "dashboard", label: "Resumen", shortLabel: "Resumen" },
  { id: "register", label: "Registrar gastos", shortLabel: "Registrar" },
  { id: "history", label: "Historial y reportes", shortLabel: "Historial" },
  { id: "profile", label: "Perfil y seguridad", shortLabel: "Perfil" },
];

export function Layout({ activeView, onNavigate, user, onLogout, children }) {
  return (
    <div className="app-shell">
      {/* Encabezado móvil */}
      <header className="mobile-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">CG</span>
          <span>controlGastos</span>
        </div>
        <div className="row-wrap">
          {MOCKS_ENABLED && <span className="badge badge-warning">Demo</span>}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
            Salir
          </button>
        </div>
      </header>

      {/* Barra lateral escritorio */}
      <aside className="app-sidebar" aria-label="Navegación principal">
        <div>
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">CG</span>
            <span>controlGastos</span>
          </div>
          {MOCKS_ENABLED && (
            <div style={{ marginTop: "0.65rem" }}>
              <span className="badge badge-warning">Modo demo local (Mocks)</span>
            </div>
          )}

          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sidebar-btn ${activeView === item.id ? "active" : ""}`}
                onClick={() => onNavigate(item.id)}
                aria-current={activeView === item.id ? "page" : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="user-chip">
            <strong>{user?.nombre || "Usuario"}</strong>
            <span>{user?.correo || ""}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
      <main className="app-main">{children}</main>

      {/* Navegación inferior móvil */}
      <nav className="mobile-nav" aria-label="Navegación móvil">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-btn ${activeView === item.id ? "active" : ""}`}
            onClick={() => onNavigate(item.id)}
            aria-current={activeView === item.id ? "page" : undefined}
          >
            <span>{item.shortLabel}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
