/**
 * Rate limiter de ventana deslizante para el Chatbot financiero personal.
 * Regla de negocio #5 (AGENTS.md): máximo 2 peticiones por minuto por usuario.
 */
export const CHATBOT_MAX_REQUESTS = 2;
export const CHATBOT_WINDOW_MS = 60_000;

export function createRateLimiter({
  maxRequests = CHATBOT_MAX_REQUESTS,
  windowMs = CHATBOT_WINDOW_MS,
} = {}) {
  let timestamps = [];

  function prune(now) {
    timestamps = timestamps.filter((ts) => now - ts < windowMs);
  }

  return {
    canSend(now = Date.now()) {
      prune(now);
      return timestamps.length < maxRequests;
    },

    recordRequest(now = Date.now()) {
      prune(now);
      if (timestamps.length >= maxRequests) {
        return false;
      }
      timestamps.push(now);
      return true;
    },

    getRemainingQuota(now = Date.now()) {
      prune(now);
      return Math.max(0, maxRequests - timestamps.length);
    },

    getRemainingCooldownMs(now = Date.now()) {
      prune(now);
      if (timestamps.length < maxRequests) return 0;
      const oldest = timestamps[0];
      return Math.max(0, windowMs - (now - oldest));
    },

    /**
     * Fuerza enfriamiento (ej. si el backend responde 429 Too Many Requests).
     */
    forceCooldown(now = Date.now()) {
      timestamps = Array.from({ length: maxRequests }, () => now);
    },

    reset() {
      timestamps = [];
    },
  };
}
