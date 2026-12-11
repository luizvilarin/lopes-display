import React, { useState, useEffect, useCallback } from "react";
import { avisoService } from "@/services/avisoService";
import type { Aviso } from "@/types/aviso";
import logoBranca from "@/assets/logo-branca.png";

interface AvisosTVProps {
  activeUnitId?: string;
  onFinishedCycle?: () => void;
}

export function AvisosTV({ activeUnitId, onFinishedCycle }: AvisosTVProps) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const list = await avisoService.getAvisos(activeUnitId === "Todas" ? undefined : activeUnitId, true);
        setAvisos(list);
      } catch (e) {
        console.error("Erro ao carregar avisos na TV:", e);
      } finally {
        setLoading(false);
      }
    };
    load();

    const handleUpdate = () => load();
    window.addEventListener("lopes_avisos_updated", handleUpdate);
    return () => window.removeEventListener("lopes_avisos_updated", handleUpdate);
  }, [activeUnitId]);

  const currentAviso = avisos[currentIndex] || avisos[0];
  const duracao = (currentAviso?.duracao_segundos || 8) * 1000;

  const goTo = useCallback((nextIdx: number) => {
    setFading(true);
    setTimeout(() => {
      setCurrentIndex(nextIdx);
      setFading(false);
    }, 400);
  }, []);

  // Loop de Autoplay
  useEffect(() => {
    if (avisos.length <= 1) {
      if (avisos.length === 1 && onFinishedCycle) {
        const t = setTimeout(() => onFinishedCycle(), duracao);
        return () => clearTimeout(t);
      }
      return;
    }

    const timer = setInterval(() => {
      const next = currentIndex + 1;
      if (next >= avisos.length) {
        if (onFinishedCycle) onFinishedCycle();
        goTo(0);
      } else {
        goTo(next);
      }
    }, duracao);

    return () => clearInterval(timer);
  }, [avisos.length, currentIndex, duracao, goTo, onFinishedCycle]);

  // Teclado (Setas para avançar/voltar)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        goTo((currentIndex + 1) % avisos.length);
      } else if (e.key === "ArrowLeft") {
        goTo((currentIndex - 1 + avisos.length) % avisos.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [currentIndex, avisos.length, goTo]);

  if (loading) {
    return (
      <div style={{ width: "100%", height: "calc(100vh - 68px)", background: "#0A0A0F", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.1)", borderTopColor: "#E30613", animation: "spin 1s linear infinite" }} />
      </div>
    );
  }

  if (avisos.length === 0) {
    return (
      <div style={{ width: "100%", height: "calc(100vh - 68px)", background: "#0A0A0F", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff" }}>
        <img src={logoBranca} alt="Lopes" style={{ height: 36, opacity: 0.7, marginBottom: 20 }} />
        <h2 style={{ fontFamily: "'Barlow', sans-serif", fontSize: 22, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>
          Nenhum aviso ativo no momento
        </h2>
        <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13, marginTop: 4 }}>
          Cadastre comunicados ou importe uma apresentação em PDF no Painel Administrativo.
        </p>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "calc(100vh - 68px)", background: "#000000", position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {/* Imagem do Aviso em Alta Resolução */}
      <div style={{ position: "absolute", inset: 0, opacity: fading ? 0 : 1, transition: "opacity 400ms ease", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <img
          src={currentAviso.imagem_url}
          alt={currentAviso.titulo}
          style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }}
        />
      </div>

      {/* Barra de Progresso Superior */}
      {avisos.length > 1 && (
        <div style={{ position: "absolute", top: 16, left: 60, right: 60, display: "flex", gap: 6, zIndex: 10 }}>
          {avisos.map((_, i) => (
            <div
              key={i}
              onClick={() => goTo(i)}
              style={{
                height: 3, flex: 1, borderRadius: 2,
                background: i < currentIndex ? "#E30613" : i === currentIndex ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.12)",
                overflow: "hidden", cursor: "pointer"
              }}
            >
              {i === currentIndex && (
                <div
                  style={{
                    height: "100%", background: "#E30613",
                    transformOrigin: "left",
                    animation: `progressFill ${currentAviso.duracao_segundos || 8}s linear forwards`
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rodapé Informativo Discreto */}
      <div style={{ position: "absolute", bottom: 20, left: 40, right: 40, display: "flex", alignItems: "center", justifyContent: "space-between", zIndex: 10, pointerEvents: "none" }}>
        <div style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(8px)", padding: "6px 14px", borderRadius: 20, border: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E30613", boxShadow: "0 0 8px #E30613" }} />
          <span style={{ color: "#fff", fontSize: 12, fontWeight: 700, fontFamily: "'Barlow', sans-serif", letterSpacing: ".08em", textTransform: "uppercase" }}>
            {currentAviso.titulo}
          </span>
        </div>

        <div style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(8px)", padding: "6px 12px", borderRadius: 20, border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: 700 }}>
          {currentIndex + 1} / {avisos.length}
        </div>
      </div>

      {/* Botões Laterais de Navegação (Hover) */}
      {avisos.length > 1 && (
        <>
          <button
            onClick={() => goTo((currentIndex - 1 + avisos.length) % avisos.length)}
            style={{
              position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)",
              background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.15)",
              color: "#fff", width: 44, height: 44, borderRadius: 12, cursor: "pointer",
              fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
              backdropFilter: "blur(8px)", transition: "all 200ms ease", zIndex: 20
            }}
          >
            ←
          </button>

          <button
            onClick={() => goTo((currentIndex + 1) % avisos.length)}
            style={{
              position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)",
              background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.15)",
              color: "#fff", width: 44, height: 44, borderRadius: 12, cursor: "pointer",
              fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
              backdropFilter: "blur(8px)", transition: "all 200ms ease", zIndex: 20
            }}
          >
            →
          </button>
        </>
      )}
    </div>
  );
}
