import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { ConfirmModal } from "../../components/ConfirmModal.jsx";
import { MOCKS_ENABLED } from "../../services/httpClient.js";
import { mockStore } from "../../services/mockStore.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ProfilePage() {
  const { user, updateProfile, deleteAccount } = useAuth();
  const { showToast } = useToast();

  const [nombre, setNombre] = useState(user?.nombre || "");
  const [correo, setCorreo] = useState(user?.correo || "");
  const [contrasenia, setContrasenia] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [mfaEnabled, setMfaEnabled] = useState(() => {
    if (!MOCKS_ENABLED) return false;
    return Boolean(mockStore.getActiveUser()?.mfaEnabled);
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");
    if (!nombre.trim() || !EMAIL_REGEX.test(correo.trim()) || !contrasenia.trim()) {
      setError("Completa nombre, correo válido y tu nueva o actual contraseña para guardar.");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        nombre: nombre.trim(),
        correo: correo.trim(),
        contrasenia,
      });
      setContrasenia("");
      showToast("Perfil actualizado correctamente.", "success");
    } catch (err) {
      setError(err.message || "No se pudo actualizar el perfil.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMfa = () => {
    if (!MOCKS_ENABLED) {
      showToast(
        "El flujo MFA está preparado en el frontend y se activará en cuanto el backend exponga el endpoint OTP.",
        "info",
        5000,
      );
      return;
    }
    const db = mockStore.getDb();
    const active = db.users.find((u) => u.id === db.activeUserId);
    if (active) {
      active.mfaEnabled = !active.mfaEnabled;
      mockStore.saveDb(db);
      setMfaEnabled(active.mfaEnabled);
      showToast(
        active.mfaEnabled
          ? "MFA (demo) activado: se pedirá un código de 6 dígitos al iniciar sesión."
          : "MFA (demo) desactivado.",
        "success",
      );
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      showToast("Tu cuenta ha sido eliminada.", "info");
    } catch (err) {
      showToast(err.message || "No se pudo eliminar la cuenta.", "error");
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Perfil y seguridad</h1>
          <p className="page-subtitle">
            Administra tus credenciales, la verificación en dos pasos y la privacidad de tu cuenta.
          </p>
        </div>
      </div>

      {/* Actualizar perfil */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Datos de la cuenta</h2>
        </div>

        <form className="stack-md" onSubmit={handleUpdate} noValidate>
          <div className="form-grid form-grid-2">
            <div className="field">
              <label htmlFor="prof-nombre">Nombre</label>
              <input
                id="prof-nombre"
                type="text"
                className="input"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="prof-correo">Correo electrónico</label>
              <input
                id="prof-correo"
                type="email"
                className="input"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="prof-pass">Contraseña (requerida para confirmar cambios)</label>
            <input
              id="prof-pass"
              type="password"
              className="input"
              placeholder="Ingresa tu nueva o actual contraseña"
              value={contrasenia}
              onChange={(e) => setContrasenia(e.target.value)}
              required
            />
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Guardando..." : "Actualizar credenciales"}
            </button>
          </div>
        </form>
      </section>

      {/* MFA */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Autenticación en dos pasos (MFA / OTP)</h2>
            <p className="field-hint">
              Protege tu cuenta solicitando un código temporal adicional al iniciar sesión.
            </p>
          </div>
          <span className={`badge ${mfaEnabled ? "badge-primary" : ""}`}>
            {mfaEnabled ? "Activado (Demo)" : MOCKS_ENABLED ? "Desactivado" : "Preparado para backend"}
          </span>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={handleToggleMfa}>
          {mfaEnabled ? "Desactivar MFA" : "Configurar verificación en dos pasos"}
        </button>
      </section>

      {/* Zona de peligro */}
      <section className="card" style={{ borderColor: "#fca5a5" }}>
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ color: "var(--color-danger)" }}>
              Eliminar cuenta
            </h2>
            <p className="field-hint">
              Esta acción elimina permanentemente tu usuario y todos los gastos asociados. No se puede deshacer.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setShowDeleteModal(true)}
          >
            Eliminar mi cuenta
          </button>
        </div>
      </section>

      <ConfirmModal
        open={showDeleteModal}
        title="¿Eliminar cuenta permanentemente?"
        message="Se borrará tu perfil y todo tu historial de gastos de forma irreversible. ¿Deseas continuar?"
        confirmLabel="Sí, eliminar cuenta"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}
