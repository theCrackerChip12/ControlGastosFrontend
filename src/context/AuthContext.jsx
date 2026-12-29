import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authService } from "../services/authService.js";
import { setUnauthorizedHandler, MOCKS_ENABLED } from "../services/httpClient.js";
import { mockStore } from "../services/mockStore.js";
import { useToast } from "./ToastContext.jsx";

const SESSION_META_KEY = "cg_session_meta";
const AuthContext = createContext(null);

function readSessionMeta() {
  try {
    const raw = sessionStorage.getItem(SESSION_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSessionMeta(meta) {
  try {
    if (meta) {
      sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
    } else {
      sessionStorage.removeItem(SESSION_META_KEY);
    }
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser] = useState(() => {
    if (MOCKS_ENABLED) {
      const mockUser = mockStore.getActiveUser();
      return mockUser ? { nombre: mockUser.nombre, correo: mockUser.correo } : null;
    }
    return readSessionMeta();
  });
  const [mfaPending, setMfaPending] = useState(null);
  const [sessionNotice, setSessionNotice] = useState("");

  const clearLocalSession = useCallback((notice = "") => {
    setUser(null);
    setMfaPending(null);
    writeSessionMeta(null);
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  // Interceptor global 401: limpia estado local y regresa al login
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      clearLocalSession(message);
      showToast(message || "Tu sesión ha expirado. Inicia sesión nuevamente.", "warning", 5000);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearLocalSession, showToast]);

  const login = useCallback(async ({ correo, contrasenia }) => {
    setSessionNotice("");
    const result = await authService.login({ correo, contrasenia });
    if (result?.mfaRequired) {
      setMfaPending({ correo, nombre: result?.datos?.nombre || "" });
      return { mfaRequired: true };
    }
    const profile = {
      nombre: result?.datos?.nombre || correo.split("@")[0],
      correo: result?.datos?.correo || correo,
    };
    setUser(profile);
    writeSessionMeta(profile);
    return { mfaRequired: false, profile };
  }, []);

  const verifyMfa = useCallback(async (code) => {
    if (!mfaPending) return;
    const result = await authService.verifyMfa({ correo: mfaPending.correo, code });
    const profile = {
      nombre: result?.datos?.nombre || mfaPending.nombre || mfaPending.correo.split("@")[0],
      correo: result?.datos?.correo || mfaPending.correo,
    };
    setUser(profile);
    setMfaPending(null);
    writeSessionMeta(profile);
    return profile;
  }, [mfaPending]);

  const cancelMfa = useCallback(() => {
    setMfaPending(null);
  }, []);

  const register = useCallback(async ({ nombre, correo, contrasenia }) => {
    return authService.register({ nombre, correo, contrasenia });
  }, []);

  const updateProfile = useCallback(async ({ nombre, correo, contrasenia }) => {
    const result = await authService.updateProfile({ nombre, correo, contrasenia });
    const updated = {
      nombre: result?.datos?.nombre || nombre,
      correo: result?.datos?.correo || correo,
    };
    setUser(updated);
    writeSessionMeta(updated);
    return updated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Incluso si la cookie ya expiró (401), limpiamos siempre el estado local
    } finally {
      clearLocalSession("");
    }
  }, [clearLocalSession]);

  const deleteAccount = useCallback(async () => {
    await authService.deleteAccount();
    clearLocalSession("Tu cuenta ha sido eliminada permanentemente.");
  }, [clearLocalSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        mfaPending,
        sessionNotice,
        setSessionNotice,
        login,
        verifyMfa,
        cancelMfa,
        register,
        updateProfile,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
