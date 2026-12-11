import {createClient} from "@supabase/supabase-js";
import {createHash,randomBytes,randomUUID} from "node:crypto";

const COOKIE="__Host-lopes-admin";
const ttl=12*60*60;
const hash=token=>createHash("sha256").update(token).digest("hex");
const tokenFrom=req=>{
 const value=(req.headers.cookie||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||"";
 return /^[a-f0-9]{64}$/.test(value)?value:null;
};
const cookie=(token,maxAge)=>`${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const fail=(res,status,error)=>res.status(status).json({error});
const pick=(data,fields)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(data??{},k)).map(k=>[k,data[k]]));
const validId=id=>typeof id==="string"&&id.length>0&&id.length<=150;
const fieldsCampaign=["id","title","theme","enabled","theme_enabled","starts_at","ends_at","theme_starts_at","theme_ends_at","position","repeat_every_cycles"];
const fieldsItem=["id","campaign_id","title","kind","details","image_url","enabled","starts_at","ends_at","duration_seconds","position","units"];
const fieldsAviso=["id","titulo","subtitulo","imagem_url","unidade_id","imovel_id","imovel_titulo","ordem","duracao_segundos","ativo","exibir_placar","exibir_sinalizacao"];
const extensions={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
function checked(result){if(result.error)throw new Error("Não foi possível gravar ou consultar o banco.");return result.data;}

export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return fail(res,405,"Método não permitido.");
 // Same-origin JSON requests only; cookie is never accessible to JavaScript.
 try{if(!req.headers.origin||new URL(req.headers.origin).protocol!=="https:"||new URL(req.headers.origin).host!==req.headers.host)return fail(res,403,"Origem não autorizada.");}
 catch{return fail(res,403,"Origem não autorizada.");}
 if(!(req.headers["content-type"]||"").includes("application/json"))return fail(res,415,"Formato não permitido.");
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return fail(res,503,"Acesso administrativo ainda não configurado no servidor.");
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 let action;
 try {
  const body=typeof req.body==="string"?JSON.parse(req.body):req.body||{};
  ({action}=body);
  const {data}=body;
  if(action==="login"){
   if(typeof data?.pin!=="string"||!/^[0-9]{1,6}$/.test(data.pin))return fail(res,400,"PIN inválido.");
   const token=randomBytes(32).toString("hex");
   const result=checked(await db.rpc("display_admin_login",{p_pin:data.pin,p_token_hash:hash(token)}));
   if(result==="limited")return fail(res,429,"Muitas tentativas. Aguarde 10 minutos.");
   if(result!=="ok")return fail(res,401,"PIN incorreto.");
   res.setHeader("Set-Cookie",cookie(token,ttl));
   return res.status(200).json({ok:true});
  }
  const token=tokenFrom(req);
  const session=token?checked(await db.from("display_admin_sessions").select("token_hash").eq("token_hash",hash(token)).gt("expires_at",new Date().toISOString()).maybeSingle()):null;
  if(action==="status")return res.status(200).json({authorized:!!session});
  if(action==="logout"){
   if(session)checked(await db.from("display_admin_sessions").delete().eq("token_hash",hash(token)));
   res.setHeader("Set-Cookie",cookie("",0));return res.status(200).json({ok:true});
  }
  if(!session)return fail(res,401,"Sessão encerrada. Entre novamente com o PIN do painel.");
  if(action==="pin.change"){
   if(typeof data?.pin!=="string"||!/^[0-9]{4,6}$/.test(data.pin))return fail(res,400,"Use um PIN de 4 a 6 dígitos.");
   checked(await db.from("admin_auth").update({pin:data.pin}).eq("id",1).select("id").single());
   checked(await db.from("display_admin_sessions").delete().neq("token_hash",hash(token)));
   return res.status(200).json({ok:true});
  }
  if(action==="campaign.list"){
   const [c,i]=await Promise.all([db.from("display_campaigns").select("*").order("position"),db.from("display_campaign_items").select("*").order("position")]);
   return res.status(200).json({campaigns:checked(c)??[],items:checked(i)??[]});
  }
  if(action==="campaign.save"||action==="campaign.item.save"){
   if(!validId(data?.id))return fail(res,400,"Identificador inválido.");
   const item=action==="campaign.item.save";
   checked(await db.from(item?"display_campaign_items":"display_campaigns").upsert(pick(data,item?fieldsItem:fieldsCampaign)));
   return res.status(200).json({ok:true});
  }
  if(action==="artwork.upload"){
   const extension=Object.hasOwn(extensions,data?.type)?extensions[data.type]:null;
   if(!extension||!Number.isInteger(data?.size)||data.size<1||data.size>10*1024*1024)return fail(res,400,"Arte inválida: JPG, PNG ou WEBP de até 10 MB.");
   const path=randomUUID()+"."+extension;
   const signed=checked(await db.storage.from("campaign-artwork").createSignedUploadUrl(path));
   return res.status(200).json({path,token:signed.token});
  }
  if(action==="avisos.list")return res.status(200).json({items:checked(await db.from("avisos").select("*").order("ordem"))??[]});
  if(action==="avisos.save"){
   if(!validId(data?.id))return fail(res,400,"Identificador inválido.");
   return res.status(200).json({item:checked(await db.from("avisos").insert(pick(data,fieldsAviso)).select().single())});
  }
  if(action==="avisos.update"){
   if(!validId(data?.id))return fail(res,400,"Identificador inválido.");
   return res.status(200).json({item:checked(await db.from("avisos").update(pick(data.patch,fieldsAviso.filter(k=>k!=="id"))).eq("id",data.id).select().single())});
  }
  if(action==="avisos.delete"){
   if(!validId(data?.id))return fail(res,400,"Identificador inválido.");
   checked(await db.from("avisos").delete().eq("id",data.id).select("id").single());return res.status(200).json({ok:true});
  }
  if(action==="avisos.reorder"){
   if(!Array.isArray(data?.ids)||data.ids.length>500||!data.ids.every(validId))return fail(res,400,"Ordem inválida.");
   for(const [index,id] of data.ids.entries())checked(await db.from("avisos").update({ordem:index+1}).eq("id",id).select("id").single());
   return res.status(200).json({ok:true});
  }
  return fail(res,400,"Operação desconhecida.");
 }catch(e){console.error("Lopes admin operation failed:",action);return fail(res,503,"Operação indisponível. Confira a configuração e a migração do servidor.");}
}
