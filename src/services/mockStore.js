import { getTodayISO } from "../utils/formatters.js";

/**
 * Almacén simulado estrictamente aislado por usuario para pruebas de UI
 * cuando VITE_ENABLE_MOCKS=true.
 */
const STORAGE_KEY = "cg_mock_db_v1";

function createSeedExpenses() {
  const today = new Date();
  const daysAgo = (n) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
    return getTodayISO(d);
  };

  return [
    {
      id: "mock-1",
      fecha: daysAgo(0),
      descripcion: "Pechuga de pollo fresca",
      precio: 14.5,
      categoria: 2,
      unidad: 2,
      costo_unidad: 7.25,
      cantidad_unidad: 2,
    },
    {
      id: "mock-2",
      fecha: daysAgo(1),
      descripcion: "Pasaje transporte urbano",
      precio: 3.6,
      categoria: 3,
      unidad: 1,
      costo_unidad: 1.8,
      cantidad_unidad: 2,
    },
    {
      id: "mock-3",
      fecha: daysAgo(2),
      descripcion: "Entradas de cine",
      precio: 18.0,
      categoria: 6,
      unidad: 1,
      costo_unidad: 9.0,
      cantidad_unidad: 2,
    },
    {
      id: "mock-4",
      fecha: daysAgo(4),
      descripcion: "Carne de res molida",
      precio: 12.0,
      categoria: 2,
      unidad: 3,
      costo_unidad: 4.0,
      cantidad_unidad: 3,
    },
    {
      id: "mock-5",
      fecha: daysAgo(6),
      descripcion: "Pago servicio de internet",
      precio: 35.0,
      categoria: 4,
      unidad: null,
      costo_unidad: null,
      cantidad_unidad: null,
    },
    {
      id: "mock-6",
      fecha: daysAgo(10),
      descripcion: "Farmacia vitaminas",
      precio: 22.4,
      categoria: 5,
      unidad: 1,
      costo_unidad: 22.4,
      cantidad_unidad: 1,
    },
  ];
}

function readDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback in-memory
  }
  const initial = {
    users: [
      {
        id: 1,
        nombre: "Usuario Demo",
        correo: "demo@controlgastos.app",
        contrasenia: "demo1234",
        mfaEnabled: false,
      },
    ],
    activeUserId: null,
    expensesByUser: {
      1: createSeedExpenses(),
    },
  };
  writeDb(initial);
  return initial;
}

function writeDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

export const mockStore = {
  getDb: readDb,
  saveDb: writeDb,
  getActiveUser() {
    const db = readDb();
    if (!db.activeUserId) return null;
    return db.users.find((u) => u.id === db.activeUserId) || null;
  },
};
