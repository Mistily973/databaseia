"use client";

import { useRef, useState } from "react";
import DashboardButton from "./DashboardButton";
import DashboardInput from "./DashboardInput";
import { queryTableNaturalLanguage } from "@/lib/dashboard/queryEngine";
import type {
  ChatMessage,
  DatabaseTable,
  WhatsAppState,
} from "@/lib/dashboard/types";

interface WhatsAppViewProps {
  state: WhatsAppState;
  onChangeState: (next: WhatsAppState) => void;
  activeTable: DatabaseTable | null;
  onQuerySent: () => void;
}

export default function WhatsAppView({
  state,
  onChangeState,
  activeTable,
  onQuerySent,
}: WhatsAppViewProps) {
  const [digits, setDigits] = useState<string[]>(["4", "2", "8", "1", "", ""]);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [previewInput, setPreviewInput] = useState("");
  const [previewMessages, setPreviewMessages] = useState<ChatMessage[]>([
    { from: "user", text: "Hola! ¿Cuánto vale mi inventario?" } as never,
  ]);
  const [chatLog, setChatLog] = useState<
    { from: "user" | "bot"; text: string }[]
  >([
    { from: "user", text: "Hola! ¿Cuánto vale mi inventario?" },
    {
      from: "bot",
      text: queryTableNaturalLanguage("¿Cuánto vale mi inventario?", activeTable),
    },
    { from: "user", text: "¿Qué productos están agotados?" },
    {
      from: "bot",
      text: queryTableNaturalLanguage("¿Qué productos están agotados?", activeTable),
    },
  ]);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  void previewMessages;

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setCodeError(null);
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleVerifyCode = () => {
    if (digits.some((d) => !d)) {
      setCodeError("Ingresa los 6 dígitos del código de verificación.");
      return;
    }
    onChangeState({ ...state, step: "connected" });
  };

  const handleSendPreview = () => {
    const q = previewInput.trim();
    if (!q) return;
    setPreviewInput("");
    onQuerySent();
    const reply = queryTableNaturalLanguage(q, activeTable);
    setChatLog((prev) => [
      ...prev,
      { from: "user", text: q },
      { from: "bot", text: reply },
    ]);
    setPreviewMessages([]);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-xl bg-[#f5faf0]">
      <h1 className="text-2xl font-bold text-[#1e3d0e] mb-1">
        Conectar WhatsApp
      </h1>
      <p className="text-[#5c7a45] text-sm mb-8">
        Consulta tus bases de datos directamente desde WhatsApp con lenguaje
        natural.
      </p>

      {state.step === "connect" && (
        <>
          <div className="bg-white border border-[#c5e1a5] rounded-2xl p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-green-100 border border-green-200 flex items-center justify-center text-2xl">
                📱
              </div>
              <div>
                <p className="font-semibold text-[#1e3d0e]">
                  WhatsApp Business
                </p>
                <p className="text-xs text-[#8fad78]">
                  Integración directa con tu número
                </p>
              </div>
              <span className="ml-auto text-xs px-2 py-1 rounded-full border border-[#c5e1a5] text-[#8fad78]">
                No conectado
              </span>
            </div>
            <div className="flex flex-col gap-4">
              <DashboardInput
                label="Número de WhatsApp"
                value={state.phone}
                onChange={(phone) => onChangeState({ ...state, phone })}
                placeholder="+52 55 1234 5678"
                icon={<span className="text-xs">🇲🇽</span>}
              />
              <DashboardButton
                variant="primary"
                className="justify-center py-2.5"
                disabled={state.phone.replace(/\D/g, "").length < 10}
                onClick={() => onChangeState({ ...state, step: "pending" })}
              >
                Enviar código de verificación
              </DashboardButton>
            </div>
          </div>

          <div className="bg-white border border-[#c5e1a5] rounded-xl p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8fad78] mb-3">
              ¿Cómo funciona?
            </p>
            {[
              {
                icon: "1️⃣",
                t: "Ingresa tu número",
                d: "Recibirás un código por WhatsApp para verificar.",
              },
              {
                icon: "2️⃣",
                t: "Confirma el código",
                d: "Autoriza el acceso desde tu teléfono.",
              },
              {
                icon: "3️⃣",
                t: "Listo para consultar",
                d: "Escríbele al bot y consulta tus datos en español.",
              },
            ].map((s) => (
              <div key={s.t} className="flex items-start gap-3 mb-3 last:mb-0">
                <span className="text-lg flex-shrink-0">{s.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-[#1e3d0e]">{s.t}</p>
                  <p className="text-xs text-[#5c7a45]">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {state.step === "pending" && (
        <div className="bg-white border border-[#c5e1a5] rounded-2xl p-6">
          <div className="text-center mb-6">
            <div className="text-4xl mb-3 animate-pulse">💬</div>
            <p className="text-[#1e3d0e] font-semibold">
              Código enviado a {state.phone}
            </p>
            <p className="text-[#5c7a45] text-sm mt-1">
              Revisa WhatsApp e ingresa el código de 6 dígitos
            </p>
          </div>

          <div className="flex gap-2 justify-center mb-4">
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  inputRefs.current[i] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digit && i > 0) {
                    inputRefs.current[i - 1]?.focus();
                  }
                }}
                className="w-10 h-12 bg-[#f5faf0] border border-[#c5e1a5] rounded-lg text-center text-[#1e3d0e] font-mono text-lg font-bold focus:outline-none focus:border-[#4a8c2a] focus:ring-2 focus:ring-[#c5e1a5]"
              />
            ))}
          </div>

          {codeError && (
            <p className="text-xs text-red-600 text-center mb-4">{codeError}</p>
          )}

          <div className="flex gap-3">
            <DashboardButton
              variant="primary"
              className="flex-1 justify-center"
              onClick={handleVerifyCode}
            >
              Verificar código
            </DashboardButton>
            <DashboardButton
              variant="ghost"
              onClick={() => onChangeState({ ...state, step: "connect" })}
            >
              Atrás
            </DashboardButton>
          </div>
        </div>
      )}

      {state.step === "connected" && (
        <>
          <div className="bg-green-50 border border-green-200 rounded-2xl p-6 mb-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-green-100 border border-green-200 flex items-center justify-center text-2xl">
                ✅
              </div>
              <div>
                <p className="font-semibold text-[#1e3d0e]">
                  WhatsApp conectado
                </p>
                <p className="text-xs text-green-600">{state.phone}</p>
              </div>
              <span className="ml-auto text-xs px-2 py-1 rounded-full border border-green-200 text-green-600 bg-green-50">
                Activo
              </span>
            </div>
            <DashboardButton
              variant="danger"
              onClick={() => onChangeState({ ...state, step: "connect" })}
            >
              Desconectar
            </DashboardButton>
          </div>

          <div className="bg-white border border-[#c5e1a5] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#dff0c8]">
              <p className="text-sm font-semibold text-[#1e3d0e]">
                Simulador del bot de WhatsApp
              </p>
              <p className="text-xs text-[#8fad78]">
                Prueba en vivo cómo responde el asistente sobre{" "}
                {activeTable
                  ? activeTable.name.replace(/_/g, " ")
                  : "tus datos"}
              </p>
            </div>
            <div className="p-4 bg-[#eef7e4] flex flex-col gap-3 max-h-72 overflow-y-auto">
              {chatLog.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${
                    m.from === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                      m.from === "user"
                        ? "bg-[#1a5c28] text-white rounded-br-sm"
                        : "bg-white border border-[#c5e1a5] text-[#1e3d0e] rounded-bl-sm"
                    }`}
                  >
                    {m.text
                      .split(/\*([^*]+)\*/)
                      .map((p, j) =>
                        j % 2 === 1 ? <strong key={j}>{p}</strong> : p,
                      )}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 bg-white border-t border-[#dff0c8] flex gap-2">
              <input
                value={previewInput}
                onChange={(e) => setPreviewInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSendPreview();
                }}
                placeholder="Escribe un mensaje de prueba…"
                className="flex-1 bg-[#f5faf0] border border-[#c5e1a5] rounded-lg px-3 py-2 text-xs text-[#1e3d0e] placeholder-[#8fad78] focus:outline-none focus:border-[#4a8c2a]"
              />
              <DashboardButton
                variant="primary"
                onClick={handleSendPreview}
                disabled={!previewInput.trim()}
                className="text-xs py-1.5 px-3"
              >
                Enviar
              </DashboardButton>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
