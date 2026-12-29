import { apiRequest, ApiError, MOCKS_ENABLED } from "./httpClient.js";
import { mockStore } from "./mockStore.js";

/**
 * Servicio de autenticación y gestión de cuenta de usuario.
 * Contrato backend:
 * - POST   /usuario
 * - POST   /usuario/login
 * - PUT    /usuario
 * - DELETE /usuario
 * - DELETE /usuario/logout
 */
export const authService = {
  async register({ nombre, correo, contrasenia }) {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      const exists = db.users.some(
        (u) => u.correo.toLowerCase() === correo.trim().toLowerCase(),
      );
      if (exists) {
        throw new ApiError("Ya existe una cuenta registrada con este correo.", { status: 400 });
      }
      const newUser = {
        id: Date.now(),
        nombre: nombre.trim(),
        correo: correo.trim(),
        contrasenia,
        mfaEnabled: false,
      };
      db.users.push(newUser);
      db.expensesByUser[newUser.id] = [];
      mockStore.saveDb(db);
      return {
        mensaje: "Usuario creado correctamente",
        datos: { nombre: newUser.nombre, correo: newUser.correo },
      };
    }

    return apiRequest("/usuario", {
      method: "POST",
      body: { nombre, correo, contrasenia },
      skipAuthInterceptor: true,
    });
  },

  async login({ correo, contrasenia }) {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      const user = db.users.find(
        (u) =>
          u.correo.toLowerCase() === correo.trim().toLowerCase() &&
          u.contrasenia === contrasenia,
      );
      if (!user) {
        throw new ApiError("Credenciales incorrectas", { status: 400 });
      }
      if (user.mfaEnabled) {
        return {
          mensaje: "Se requiere verificación en dos pasos",
          mfaRequired: true,
          datos: { nombre: user.nombre, correo: user.correo },
        };
      }
      db.activeUserId = user.id;
      mockStore.saveDb(db);
      return {
        mensaje: "Inicio de sesión correcto",
        datos: { nombre: user.nombre, correo: user.correo },
      };
    }

    return apiRequest("/usuario/login", {
      method: "POST",
      body: { correo, contrasenia },
      skipAuthInterceptor: true,
    });
  },

  /**
   * Flujo modular preparado para segundo factor (OTP) cuando el backend lo exponga.
   */
  async verifyMfa({ correo, code }) {
    if (MOCKS_ENABLED) {
      if (!/^\d{6}$/.test(String(code).trim())) {
        throw new ApiError("El código OTP debe tener 6 dígitos numéricos.", { status: 400 });
      }
      const db = mockStore.getDb();
      const user = db.users.find(
        (u) => u.correo.toLowerCase() === correo.trim().toLowerCase(),
      );
      if (!user) {
        throw new ApiError("Sesión de verificación no encontrada.", { status: 400 });
      }
      db.activeUserId = user.id;
      mockStore.saveDb(db);
      return {
        mensaje: "Verificación MFA completada",
        datos: { nombre: user.nombre, correo: user.correo },
      };
    }

    return apiRequest("/usuario/mfa/verify", {
      method: "POST",
      body: { correo, code },
      skipAuthInterceptor: true,
    });
  },

  async logout() {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      db.activeUserId = null;
      mockStore.saveDb(db);
      return { mensaje: "Sesión cerrada" };
    }

    return apiRequest("/usuario/logout", {
      method: "DELETE",
      skipAuthInterceptor: true,
    });
  },

  async updateProfile({ nombre, correo, contrasenia }) {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      const user = db.users.find((u) => u.id === db.activeUserId);
      if (!user) throw new ApiError("No autenticado.", { status: 401 });
      user.nombre = nombre.trim();
      user.correo = correo.trim();
      user.contrasenia = contrasenia;
      mockStore.saveDb(db);
      return {
        mensaje: "Usuario actualizado correctamente",
        datos: { nombre: user.nombre, correo: user.correo },
      };
    }

    return apiRequest("/usuario", {
      method: "PUT",
      body: { nombre, correo, contrasenia },
    });
  },

  async deleteAccount() {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      const id = db.activeUserId;
      db.users = db.users.filter((u) => u.id !== id);
      delete db.expensesByUser[id];
      db.activeUserId = null;
      mockStore.saveDb(db);
      return { mensaje: "Usuario eliminado exitosamente" };
    }

    return apiRequest("/usuario", {
      method: "DELETE",
    });
  },
};
