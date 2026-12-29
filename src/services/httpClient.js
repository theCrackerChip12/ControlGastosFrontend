export const API_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "/api";

export const MOCKS_ENABLED =
  typeof import.meta !== "undefined" &&
  String(import.meta.env?.VITE_ENABLE_MOCKS).toLowerCase() === "true";

let unauthorizedHandler = null;

/**
 * Registra un interceptor global para respuestas 401 Unauthorized.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, code = "API_ERROR" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

/**
 * Cliente HTTP basado en fetch nativo con credentials: "include" (cookie HttpOnly).
 */
export async function apiRequest(
  path,
  { method = "GET", body, headers = {}, skipAuthInterceptor = false } = {},
) {
  const url = `${API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;

  const config = {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...headers,
    },
  };

  if (body !== undefined) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new ApiError(
      "No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.",
      { status: 0, code: "NETWORK_ERROR" },
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (response.status === 401 && !skipAuthInterceptor) {
    if (typeof unauthorizedHandler === "function") {
      unauthorizedHandler(data?.mensaje || "Tu sesión ha expirado. Inicia sesión nuevamente.");
    }
    throw new ApiError(data?.mensaje || "Sesión expirada o no autenticada.", {
      status: 401,
      data,
      code: "UNAUTHORIZED",
    });
  }

  if (response.status === 429) {
    throw new ApiError(
      data?.mensaje || "Has alcanzado el límite de peticiones. Espera un momento e intenta nuevamente.",
      {
        status: 429,
        data,
        code: "RATE_LIMITED",
      },
    );
  }

  if (!response.ok) {
    throw new ApiError(
      data?.mensaje || `Error en la solicitud (código ${response.status}).`,
      {
        status: response.status,
        data,
        code: "HTTP_ERROR",
      },
    );
  }

  return data;
}
