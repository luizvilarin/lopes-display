import {supabase} from "../lib/supabase";
import {adminRequest} from "./adminSession";
import {uploadArtwork} from "@/campaign/service";
import type {Aviso} from "../types/aviso";
import {selectAvisos,type AvisoDestino} from "./avisoModel";

const updated=()=>{if(typeof window!=="undefined")window.dispatchEvent(new Event("lopes_avisos_updated"));};
async function normalizeImage(image?:string):Promise<string|undefined>{
  if(!image?.startsWith("data:"))return image;
  const blob=await (await fetch(image)).blob();
  return uploadArtwork(blob);
}
export const avisoService={
 async getAvisos(unidadeId?:string,onlyActive=false,destino?:AvisoDestino):Promise<Aviso[]>{
  if(!onlyActive){
   const {items}=await adminRequest<{items:Aviso[]}>("avisos.list");
   return selectAvisos(items,unidadeId,false,destino);
  }
  const {data,error}=await supabase.from("avisos").select("*").order("ordem",{ascending:true});
  if(error)throw error;
  return selectAvisos((data??[]) as Aviso[],unidadeId,true,destino);
 },
 async saveAviso(aviso:Omit<Aviso,"id"|"criado_em">):Promise<Aviso>{
  const imagem_url=await normalizeImage(aviso.imagem_url);
  const {item}=await adminRequest<{item:Aviso}>("avisos.save",{...aviso,imagem_url,id:"aviso-"+crypto.randomUUID()});
  updated();return item;
 },
 async updateAviso(id:string,patch:Partial<Aviso>):Promise<Aviso>{
  const imagem_url=await normalizeImage(patch.imagem_url);
  const {item}=await adminRequest<{item:Aviso}>("avisos.update",{id,patch:{...patch,...(imagem_url!==undefined?{imagem_url}:{})}});
  updated();return item;
 },
 async deleteAviso(id:string):Promise<void>{await adminRequest("avisos.delete",{id});updated();},
 async reorderAvisos(reordered:Aviso[]):Promise<void>{await adminRequest("avisos.reorder",{ids:reordered.map(a=>a.id)});updated();}
};
