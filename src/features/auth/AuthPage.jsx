import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCKS_ENABLED } from "../../services/httpClient.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const {
    login,
    register,
    verifyMfa,
    cancelMfa,
    mfaPending,
    sessionNotice,
    setSessionNotice,
  } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState("login");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState(MOCKS_ENABLED ? "demo@controlgastos.app" : "");
  const [contrasenia, setContrasenia] = useState(MOCKS_ENABLED ? "demo1234" : "");
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const validateFields = () => {
    if (mode === "register" && !nombre.trim()) {
      return "Ingresa tu nombre completo.";
    }
    if (!correo.trim() || !EMAIL_REGEX.test(correo.trim())) {
      return "Ingresa un correo electrónico válido.";
    }
    if (!contrasenia.trim() || contrasenia.trim().length < 4) {
      return "Ingresa una contraseña válida (mínimo 4 caracteres).";
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSessionNotice("");

    const validationError = validateFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await login({ correo: correo.trim(), contrasenia });
        if (!res.mfaRequired) {
          showToast("Sesión iniciada correctamente.", "success");
        }
      } else {
        await register({
          nombre: nombre.trim(),
          correo: correo.trim(),
          contrasenia,
        });
        showToast("Cuenta creada. Ahora inicia sesión con tus credenciales.", "success");
        setMode("login");
        setContrasenia("");
      }
    } catch (err) {
      setError(err.message || "Ocurrió un error al procesar la solicitud.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Ingresa un código OTP de 6 dígitos.");
      return;
    }
    setSubmitting(true);
    try {
      await verifyMfa(otpCode.trim());
      showToast("Verificación en dos pasos exitosa.", "success");
    } catch (err) {
      setError(err.message || "Código inválido.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand" style={{ justifyContent: "center", marginBottom: "0.35rem" }}>
          <span className="brand-mark" aria-hidden="true">CG</span>
          <span style={{ fontSize: "1.25rem" }}>controlGastos</span>
        </div>
        <p className="page-subtitle" style={{ textAlign: "center" }}>
          Control personal y privado de tus finanzas diarias
        </p>

        {sessionNotice && (
          <div className="alert alert-warning" style={{ marginTop: "1rem" }}>
            {sessionNotice}
          </div>
        )}

        {MOCKS_ENABLED && (
          <div className="alert alert-info" style={{ marginTop: "0.85rem" }}>
            <strong>Modo demo activo:</strong> usa <code>demo@controlgastos.app</code> /{" "}
            <code>demo1234</code> o registra tu propia cuenta local.
          </div>
        )}

        {mfaPending ? (
          <form className="stack-md" style={{ marginTop: "1.25rem" }} onSubmit={handleMfaSubmit}>
            <div className="alert alert-info">
              Ingresa el código de verificación (6 dígitos) enviado para{" "}
              <strong>{mfaPending.correo}</strong>.
            </div>
            <div className="field">
              <label htmlFor="otp-code">Código de verificación (MFA)</label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="input"
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Verificando..." : "Verificar código"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                cancelMfa();
                setOtpCode("");
                setError("");
              }}
            >
              Volver al inicio de sesión
            </button>
          </form>
        ) : (
          <>
            <div className="tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={`tab-btn ${mode === "login" ? "active" : ""}`}
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className={`tab-btn ${mode === "register" ? "active" : ""}`}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Crear cuenta
              </button>
            </div>

            <form className="stack-md" onSubmit={handleSubmit} noValidate>
              {mode === "register" && (
                <div className="field">
                  <label htmlFor="auth-nombre">Nombre</label>
                  <input
                    id="auth-nombre"
                    type="text"
                    className="input"
                    placeholder="Ej. Ana Gómez"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="auth-correo">Correo electrónico</label>
                <input
                  id="auth-correo"
                  type="email"
                  className="input"
                  placeholder="tucorreo@ejemplo.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="auth-pass">Contraseña</label>
                <input
                  id="auth-pass"
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={contrasenia}
                  onChange={(e) => setContrasenia(e.target.value)}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
              </div>

              {error && <div className="alert alert-danger">{error}</div>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting
                  ? "Procesando..."
                  : mode === "login"
                    ? "Ingresar"
                    : "Registrarme"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
