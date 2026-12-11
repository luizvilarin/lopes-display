import { supabase } from "../lib/supabase";
import type { Aviso } from "../types/aviso";
import { selectAvisos, type AvisoDestino } from "./avisoModel";

const UPDATED_EVENT = "lopes_avisos_updated";
function updated() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(UPDATED_EVENT));
}

async function requireMarketing() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (data.session?.user.app_metadata?.lopes_campaign_admin !== true) {
    throw new Error("Entre com a conta de marketing na aba Campanha Natal para administrar avisos.");
  }
}

export const avisoService = {
  async getAvisos(unidadeId?: string, onlyActive = false, destino?: AvisoDestino): Promise<Aviso[]> {
    const { data, error } = await supabase.from("avisos").select("*").order("ordem", { ascending: true });
    if (error) throw error;
    return selectAvisos((data ?? []) as Aviso[], unidadeId, onlyActive, destino);
  },

  async saveAviso(aviso: Omit<Aviso, "id" | "criado_em">): Promise<Aviso> {
    await requireMarketing();
    const { data, error } = await supabase.from("avisos").insert({
      ...aviso, id: "aviso-" + crypto.randomUUID(), criado_em: new Date().toISOString()
    }).select().single();
    if (error) throw error;
    updated();
    return data as Aviso;
  },

  async updateAviso(id: string, patch: Partial<Aviso>): Promise<Aviso> {
    await requireMarketing();
    const { data, error } = await supabase.from("avisos").update(patch).eq("id", id).select().single();
    if (error) throw error;
    updated();
    return data as Aviso;
  },

  async deleteAviso(id: string): Promise<void> {
    await requireMarketing();
    const { data, error } = await supabase.from("avisos").delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("O aviso não foi encontrado ou sua conta não possui permissão para removê-lo.");
    updated();
  },

  async reorderAvisos(reordered: Aviso[]): Promise<void> {
    await requireMarketing();
    for (const [index, item] of reordered.entries()) {
      const { error } = await supabase.from("avisos").update({ ordem: index + 1 }).eq("id", item.id).select("id").single();
      if (error) throw error;
    }
    updated();
  }
};
