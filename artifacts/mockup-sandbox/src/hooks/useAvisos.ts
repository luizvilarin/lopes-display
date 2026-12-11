import { useEffect, useState } from "react";
import { avisoService } from "@/services/avisoService";
import type { Aviso } from "@/types/aviso";
import type { AvisoDestino } from "@/services/avisoModel";

/** TVs consultam o banco a cada 30s. Nunca exibir comunicados antigos durante falhas. */
export function useAvisos(unidadeId?: string, destino?: AvisoDestino, enabled = true) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let disposed = false, pending = false, queued = false;
    setAvisos([]);
    setLoading(enabled);
    if (!enabled) return;
    const refresh = async () => {
      if (disposed) return;
      if (pending) { queued = true; return; }
      pending = true;
      try {
        const list = await avisoService.getAvisos(unidadeId, true, destino);
        if (!disposed) setAvisos(prev => JSON.stringify(prev) === JSON.stringify(list) ? prev : list);
      } catch (error) {
        if (!disposed) setAvisos(prev => prev.length ? [] : prev);
        console.warn("Avisos indisponíveis:", error);
      } finally {
        pending = false;
        if (!disposed) {
          setLoading(false);
          if (queued) { queued = false; void refresh(); }
        }
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener("lopes_avisos_updated", refresh);
    return () => {
      disposed = true; window.clearInterval(interval);
      window.removeEventListener("lopes_avisos_updated", refresh);
    };
  }, [unidadeId, destino, enabled]);
  return { avisos, loading };
}
