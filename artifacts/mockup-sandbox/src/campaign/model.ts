export const UNITS = [
  {id:"marista", name:"Marista"}, {id:"jd-goias", name:"Jardim Goiás"},
  {id:"bueno", name:"Bueno"}, {id:"oeste", name:"Oeste"}
] as const;
export type Campaign = {
  id:string; title:string; theme:"default"|"christmas"; enabled:boolean;
  theme_enabled:boolean; starts_at:string; ends_at:string; theme_starts_at:string; theme_ends_at:string;
  position:number; repeat_every_cycles:number;
};
export type CampaignItem = {
  id:string; campaign_id:string; title:string; kind:"internal"|"product"; details:string;
  image_url:string|null; enabled:boolean; starts_at:string; ends_at:string;
  duration_seconds:number; position:number; units:string[];
};
export type ProgramItem = CampaignItem & {campaign:Campaign};
export const inWindow = (start:string, end:string, now=Date.now()) =>
  Number.isFinite(Date.parse(start)) && Number.isFinite(Date.parse(end)) &&
  Date.parse(start)<=now && now<Date.parse(end);
export function getProgram(campaigns:Campaign[], items:CampaignItem[], unit:string, now=Date.now()):ProgramItem[] {
  const map=new Map(campaigns.filter(c=>c.enabled && inWindow(c.starts_at,c.ends_at,now)).map(c=>[c.id,c]));
  return items.flatMap(item=>{
    const campaign=map.get(item.campaign_id);
    return campaign && item.enabled && !!item.image_url && inWindow(item.starts_at,item.ends_at,now) &&
      (item.units.length===0 || item.units.includes(unit)) ? [{...item,campaign}] : [];
  }).sort((a,b)=>a.campaign.position-b.campaign.position || a.position-b.position || a.id.localeCompare(b.id));
}
export const programForCycle=(items:ProgramItem[],cycle:number)=>items.filter(item=>cycle%Math.max(1,item.campaign.repeat_every_cycles||1)===0);
export function getTheme(campaigns:Campaign[],now=Date.now()):Campaign["theme"] {
  return [...campaigns].sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id))
    .find(c=>c.theme_enabled && c.theme!=="default" && inWindow(c.theme_starts_at,c.theme_ends_at,now))?.theme ?? "default";
}
export function itemStatus(item:CampaignItem,campaign:Campaign,now=Date.now()) {
  if(!item.image_url) return "Rascunho · sem arte";
  if(!item.enabled || !campaign.enabled) return "Pausado";
  if(now>=Math.min(Date.parse(item.ends_at),Date.parse(campaign.ends_at))) return "Encerrado";
  if(now<Math.max(Date.parse(item.starts_at),Date.parse(campaign.starts_at))) return "Programado";
  return "Em exibição";
}
// datetime-local inputs represent Goiânia local time (UTC-03 in Dec 2026).
export const brInput = (iso:string) => {
  if(!iso) return "";
  const d=new Date(iso);
  if(!Number.isFinite(d.getTime())) return "";
  const parts=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(d);
  return parts.replace(" ","T");
};
export const fromBrInput=(value:string)=> { const parsed=new Date(value+"-03:00"); return Number.isFinite(parsed.getTime())?parsed.toISOString():""; };
export const validWindow=(a:string,b:string)=> Number.isFinite(Date.parse(a)) && Number.isFinite(Date.parse(b)) && Date.parse(a)<Date.parse(b);
