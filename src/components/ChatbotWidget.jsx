import { useEffect, useMemo, useRef, useState } from "react";
import { chatbotService } from "../services/chatbotService.js";
import {
  CHATBOT_MAX_REQUESTS,
  createRateLimiter,
} from "../utils/rateLimiter.js";

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "assistant",
  text: 'Hola. Soy tu asistente financiero personal. Pregúntame sobre tus gastos, por ejemplo: "¿Cuánto gasté en pollo?" o "¿En qué gasto más?"',
};

export function ChatbotWidget({ userExpenses = [], categoriesMap = {} }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [sending, setSending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [remainingQuota, setRemainingQuota] = useState(CHATBOT_MAX_REQUESTS);

  const rateLimiter = useMemo(() => createRateLimiter(), []);
  const endRef = useRef(null);

  const syncRateState = () => {
    const ms = rateLimiter.getRemainingCooldownMs();
    setCooldownSec(Math.ceil(ms / 1000));
    setRemainingQuota(rateLimiter.getRemainingQuota());
  };

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(syncRateState, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    if (!rateLimiter.canSend()) {
      syncRateState();
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: question },
    ]);
    setInput("");
    setSending(true);

    try {
      const { respuesta } = await chatbotService.sendQuestion({
        question,
        rateLimiter,
        userExpenses,
        categoriesMap,
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: respuesta },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: error.message || "No se pudo procesar tu consulta en este momento.",
        },
      ]);
    } finally {
      setSending(false);
      syncRateState();
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setOpen(true)}
        aria-label="Abrir asistente financiero personal"
      >
        <span>Asistente</span>
      </button>
    );
  }

  return (
    <section className="chatbot-panel" aria-label="Chatbot financiero personal">
      <div className="chatbot-header">
        <div>
          <strong style={{ fontSize: "0.95rem" }}>Asistente Financiero</strong>
          <div style={{ fontSize: "0.74rem", opacity: 0.9 }}>
            Límite: máx. {CHATBOT_MAX_REQUESTS} consultas / min
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(255,255,255,0.18)", color: "#fff" }}
          onClick={() => setOpen(false)}
          aria-label="Cerrar asistente"
        >
          ✕
        </button>
      </div>

      <div className="chatbot-privacy">
        Privacidad activa: este asistente solo consulta los gastos de tu cuenta autenticada.
      </div>

      <div className="chatbot-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.role}`}>
            {msg.text}
          </div>
        ))}
        {sending && (
          <div className="chat-bubble assistant">Analizando tus gastos...</div>
        )}
        <div ref={endRef} />
      </div>

      <form className="chatbot-footer" onSubmit={handleSubmit}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "0.75rem",
            color: cooldownSec > 0 ? "var(--color-warning)" : "var(--color-text-muted)",
          }}
        >
          <span>
            {cooldownSec > 0
              ? `Enfriamiento activo: espera ${cooldownSec}s`
              : `Consultas disponibles: ${remainingQuota}/${CHATBOT_MAX_REQUESTS}`}
          </span>
        </div>

        <div style={{ display: "flex", gap: "0.45rem" }}>
          <input
            type="text"
            className="input"
            placeholder="Ej. ¿Cuánto gasté en carne?"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || cooldownSec > 0}
            aria-label="Pregunta al asistente financiero"
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={sending || cooldownSec > 0 || !input.trim()}
          >
            Enviar
          </button>
        </div>
      </form>
    </section>
  );
}
