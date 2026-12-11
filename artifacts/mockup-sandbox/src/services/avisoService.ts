import { supabase } from "../lib/supabase";
import type { Aviso } from "../types/aviso";
import capaReuniaoGeralPodio from "@/assets/capas/capa-reuniao-geral-podio.png";

const STORAGE_KEY = "lopes_avisos_store";

export const DEFAULT_AVISOS: Aviso[] = [
  {
    id: "aviso-reuniao-geral-07-10",
    titulo: "Reunião Geral — Pódio Grupo Lopes",
    subtitulo: "Amanhã 07/10 às 08h30 no CRECI-GO — Ed. Palácio dos Colibris",
    imagem_url: capaReuniaoGeralPodio,
    unidade_id: "Todas",
    imovel_id: null,
    ordem: 1,
    duracao_segundos: 8,
    ativo: true,
    exibir_placar: true,
    exibir_sinalizacao: true,
    criado_em: new Date().toISOString()
  }
];

function getLocalAvisos(): Aviso[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_AVISOS));
      return DEFAULT_AVISOS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_AVISOS));
      return DEFAULT_AVISOS;
    }
    return parsed;
  } catch (e) {
    return DEFAULT_AVISOS;
  }
}

function setLocalAvisos(list: Aviso[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    // Dispara evento customizado para sincronizar abas do mesmo navegador em tempo real
    window.dispatchEvent(new CustomEvent("lopes_avisos_updated"));
  } catch (e) {
    console.error("Erro ao salvar avisos localmente:", e);
  }
}

export const avisoService = {
  getAvisos: async (unidade_id?: string, onlyAtivos = false): Promise<Aviso[]> => {
    try {
      const { data, error } = await supabase.from("avisos").select("*").order("ordem", { ascending: true });
      if (!error && data && data.length > 0) {
        let result: Aviso[] = data;
        if (onlyAtivos) {
          result = result.filter(a => a.ativo);
        }
        if (unidade_id && unidade_id !== "Todas") {
          result = result.filter(a => !a.unidade_id || a.unidade_id === "Todas" || a.unidade_id === unidade_id);
        }
        return result.sort((a, b) => a.ordem - b.ordem);
      }
    } catch (e) {
      // Falha silenciosa para fallback
    }

    let local = getLocalAvisos();
    if (onlyAtivos) {
      local = local.filter(a => a.ativo);
    }
    if (unidade_id && unidade_id !== "Todas") {
      local = local.filter(a => !a.unidade_id || a.unidade_id === "Todas" || a.unidade_id === unidade_id);
    }
    return local.sort((a, b) => a.ordem - b.ordem);
  },

  saveAviso: async (aviso: Omit<Aviso, "id" | "criado_em">): Promise<Aviso> => {
    const newAviso: Aviso = {
      ...aviso,
      id: "aviso-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7),
      criado_em: new Date().toISOString()
    };

    // Tenta persistir no Supabase
    try {
      const { data, error } = await supabase.from("avisos").insert(newAviso).select().single();
      if (!error && data) {
        // Atualiza cache local também
        const local = getLocalAvisos();
        local.push(data);
        setLocalAvisos(local);
        return data;
      }
    } catch (e) {}

    // Fallback Local
    const local = getLocalAvisos();
    local.push(newAviso);
    setLocalAvisos(local);
    return newAviso;
  },

  updateAviso: async (id: string, patch: Partial<Aviso>): Promise<Aviso> => {
    // Tenta Supabase
    try {
      const { data, error } = await supabase.from("avisos").update(patch).eq("id", id).select().single();
      if (!error && data) {
        const local = getLocalAvisos();
        const idx = local.findIndex(a => a.id === id);
        if (idx >= 0) {
          local[idx] = { ...local[idx], ...data };
          setLocalAvisos(local);
        }
        return data;
      }
    } catch (e) {}

    // Fallback Local
    const local = getLocalAvisos();
    const idx = local.findIndex(a => a.id === id);
    if (idx >= 0) {
      local[idx] = { ...local[idx], ...patch };
      setLocalAvisos(local);
      return local[idx];
    }
    throw new Error("Aviso não encontrado");
  },

  deleteAviso: async (id: string): Promise<void> => {
    try {
      await supabase.from("avisos").delete().eq("id", id);
    } catch (e) {}

    const local = getLocalAvisos().filter(a => a.id !== id);
    setLocalAvisos(local);
  },

  reorderAvisos: async (reordered: Aviso[]): Promise<void> => {
    const updated = reordered.map((a, index) => ({
      ...a,
      ordem: index + 1
    }));
    setLocalAvisos(updated);

    // Tenta atualizar no Supabase em lote
    try {
      for (const item of updated) {
        await supabase.from("avisos").update({ ordem: item.ordem }).eq("id", item.id);
      }
    } catch (e) {}
  }
};
