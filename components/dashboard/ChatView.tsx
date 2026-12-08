"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getSuggestedQuestions,
  queryTableNaturalLanguage,
} from "@/lib/dashboard/queryEngine";
import type { ChatMessage, DatabaseTable } from "@/lib/dashboard/types";

interface ChatViewProps {
  tables: DatabaseTable[];
  initialTableId?: string;
  onQuerySent: () => void;
}

export default function ChatView({
  tables,
  initialTableId,
  onQuerySent,
}: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "bot",
      text: "Hola 👋 Soy tu asistente de datos. Puedes preguntarme cualquier cosa sobre tus bases de datos en español. Por ejemplo: *¿Cuántos productos hay en stock?*",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState(
    initialTableId ?? tables[0]?.id ?? "",
  );
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? tables[0] ?? null,
    [tables, selectedTableId],
  );

  const suggestions = useMemo(
    () => getSuggestedQuestions(activeTable),
    [activeTable],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setMessages((m) => [...m, { role: "user", text }]);
    if (!textOverride) setInput("");
    setLoading(true);
    onQuerySent();

    setTimeout(() => {
      const answer = queryTableNaturalLanguage(text, activeTable);
      setMessages((m) => [...m, { role: "bot", text: answer }]);
      setLoading(false);
    }, 550);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#f5faf0]">
      <div className="px-6 py-4 border-b border-[#c5e1a5] bg-white flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-lg font-bold text-[#1e3d0e]">Chat IA</h1>
          <p className="text-xs text-[#8fad78]">
            Consulta tus datos en lenguaje natural
          </p>
        </div>
        {tables.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#8fad78]">Base activa:</span>
            <select
              value={activeTable?.id ?? ""}
              onChange={(e) => setSelectedTableId(e.target.value)}
              className="bg-white border border-[#c5e1a5] rounded-lg px-3 py-1.5 text-sm text-[#1e3d0e] focus:outline-none focus:border-[#4a8c2a]"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="px-6 py-3 border-b border-[#c5e1a5] bg-white flex gap-2 overflow-x-auto">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendMessage(s)}
            className="flex-shrink-0 px-3 py-1.5 rounded-full border border-[#c5e1a5] text-xs text-[#5c7a45] hover:text-[#1e3d0e] hover:border-[#4a8c2a] hover:bg-[#eef7e4] transition-all cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "bot" && (
              <div className="w-7 h-7 rounded-full bg-[#c5e1a5] flex items-center justify-center text-sm mr-2 flex-shrink-0 mt-0.5">
                🤖
              </div>
            )}
            <div
              className={`max-w-[80%] md:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                msg.role === "user"
                  ? "bg-[#4a8c2a] text-white rounded-br-sm"
                  : "bg-white border border-[#c5e1a5] text-[#1e3d0e] rounded-bl-sm shadow-sm"
              }`}
            >
              {msg.text
                .split(/\*([^*]+)\*/)
                .map((p, j) =>
                  j % 2 === 1 ? <strong key={j}>{p}</strong> : p,
                )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full bg-[#c5e1a5] flex items-center justify-center text-sm mr-2 flex-shrink-0">
              🤖
            </div>
            <div className="bg-white border border-[#c5e1a5] rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-[#4a8c2a] animate-bounce"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="px-6 py-4 border-t border-[#c5e1a5] bg-white flex gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendMessage();
          }}
          placeholder="Pregunta algo sobre tus datos…"
          className="flex-1 bg-[#f5faf0] border border-[#c5e1a5] rounded-xl px-4 py-2.5 text-sm text-[#1e3d0e] placeholder-[#8fad78] focus:outline-none focus:border-[#4a8c2a] focus:ring-2 focus:ring-[#c5e1a5] transition-all"
        />
        <button
          type="button"
          onClick={() => sendMessage()}
          disabled={!input.trim() || loading}
          className="bg-[#4a8c2a] hover:bg-[#3a7020] disabled:opacity-40 text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          Enviar
        </button>
      </div>
    </div>
  );
}
