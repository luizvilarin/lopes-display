import type { Aviso } from "../types/aviso";

export type AvisoDestino = "placar" | "sinalizacao" | "avisos";

/** Uma lista vazia é um resultado válido; jamais reativar comunicados antigos. */
export function selectAvisos(rows: readonly Aviso[], unidadeId?: string, onlyActive = false, destino?: AvisoDestino): Aviso[] {
  return rows.filter(a =>
    (!onlyActive || a.ativo) &&
    (!unidadeId || unidadeId === "Todas" || !a.unidade_id || a.unidade_id === "Todas" || a.unidade_id === unidadeId) &&
    (destino !== "placar" || a.exibir_placar !== false) &&
    (destino !== "sinalizacao" || a.exibir_sinalizacao !== false)
  ).sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
}
