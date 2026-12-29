import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { ToastProvider, useToast } from "./context/ToastContext.jsx";
import { Layout } from "./components/Layout.jsx";
import { ChatbotWidget } from "./components/ChatbotWidget.jsx";
import { AuthPage } from "./features/auth/AuthPage.jsx";
import { DashboardPage } from "./features/dashboard/DashboardPage.jsx";
import { ExpenseBatchPage } from "./features/register/ExpenseBatchPage.jsx";
import { ExpenseHistoryPage } from "./features/history/ExpenseHistoryPage.jsx";
import { ProfilePage } from "./features/profile/ProfilePage.jsx";
import { expensesService } from "./services/expensesService.js";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_UNITS,
  indexById,
} from "./services/catalogs.js";

const VALID_VIEWS = new Set(["dashboard", "register", "history", "profile"]);

function getViewFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return VALID_VIEWS.has(hash) ? hash : "dashboard";
}

function AuthenticatedApp() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();

  const [activeView, setActiveView] = useState(getViewFromHash);
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [loadError, setLoadError] = useState("");

  const categoriesMap = useMemo(() => indexById(DEFAULT_CATEGORIES), []);
  const unitsMap = useMemo(() => indexById(DEFAULT_UNITS), []);

  const navigate = useCallback((view) => {
    if (!VALID_VIEWS.has(view)) return;
    setActiveView(view);
    window.location.hash = `#/${view}`;
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveView(getViewFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const fetchExpenses = useCallback(async () => {
    setLoadingExpenses(true);
    setLoadError("");
    try {
      const data = await expensesService.listExpenses();
      setExpenses(data);
    } catch (err) {
      if (err.status !== 401) {
        setLoadError(err.message || "No se pudieron cargar tus gastos.");
      }
    } finally {
      setLoadingExpenses(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleLogout = async () => {
    setExpenses([]);
    await logout();
    showToast("Sesión cerrada correctamente.", "info");
  };

  return (
    <Layout
      activeView={activeView}
      onNavigate={navigate}
      user={user}
      onLogout={handleLogout}
    >
      {loadError && (
        <div
          className="alert alert-danger"
          style={{
            marginBottom: "1rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchExpenses}>
            Reintentar
          </button>
        </div>
      )}

      {activeView === "dashboard" && (
        <DashboardPage
          expenses={expenses}
          loading={loadingExpenses}
          categoriesMap={categoriesMap}
          onNavigate={navigate}
          onRefresh={fetchExpenses}
        />
      )}

      {activeView === "register" && (
        <ExpenseBatchPage
          categories={DEFAULT_CATEGORIES}
          units={DEFAULT_UNITS}
          categoriesMap={categoriesMap}
          unitsMap={unitsMap}
          onBatchSaved={fetchExpenses}
        />
      )}

      {activeView === "history" && (
        <ExpenseHistoryPage
          expenses={expenses}
          loading={loadingExpenses}
          categories={DEFAULT_CATEGORIES}
          categoriesMap={categoriesMap}
          unitsMap={unitsMap}
          userName={user?.nombre || ""}
          onExpensesChanged={fetchExpenses}
        />
      )}

      {activeView === "profile" && <ProfilePage />}

      {/* Key ligada al usuario para garantizar aislamiento total del historial del chatbot */}
      <ChatbotWidget
        key={user?.correo || "anon"}
        userExpenses={expenses}
        categoriesMap={categoriesMap}
      />
    </Layout>
  );
}

function AppGate() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <AuthenticatedApp /> : <AuthPage />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppGate />
      </AuthProvider>
    </ToastProvider>
  );
}
