/**
 * Catálogos configurables por defecto hasta que el backend exponga
 * GET /categorias y GET /unidades.
 */
export const DEFAULT_CATEGORIES = [
  { id: 1, nombre: "General", descripcion: "Gastos generales" },
  { id: 2, nombre: "Alimentación", descripcion: "Supermercado, carnes, frutas y restaurantes" },
  { id: 3, nombre: "Transporte", descripcion: "Pasajes, combustible y movilidad" },
  { id: 4, nombre: "Hogar", descripcion: "Servicios, alquiler y mantenimiento" },
  { id: 5, nombre: "Salud", descripcion: "Farmacia, consultas y bienestar" },
  { id: 6, nombre: "Entretenimiento", descripcion: "Cine, salidas y suscripciones" },
  { id: 7, nombre: "Educación", descripcion: "Cursos, libros y materiales" },
  { id: 8, nombre: "Otros", descripcion: "Gastos varios" },
];

export const DEFAULT_UNITS = [
  { id: 1, nombre: "Unidad", abreviatura: "und." },
  { id: 2, nombre: "Kilogramo", abreviatura: "kg" },
  { id: 3, nombre: "Libra", abreviatura: "lb" },
  { id: 4, nombre: "Litro", abreviatura: "L" },
  { id: 5, nombre: "Paquete", abreviatura: "paq." },
  { id: 6, nombre: "Docena", abreviatura: "doc." },
];

export function indexById(list = []) {
  return list.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {});
}
