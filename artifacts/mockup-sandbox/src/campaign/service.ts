import {supabase} from "@/lib/supabase";
import type {Campaign,CampaignItem} from "./model";

export async function loadCampaigns() {
  const [c,i]=await Promise.all([
    supabase.from("display_campaigns").select("*").order("position"),
    supabase.from("display_campaign_items").select("*").order("position")
  ]);
  if(c.error) throw c.error;
  if(i.error) throw i.error;
  return {campaigns:(c.data??[]) as Campaign[], items:(i.data??[]) as CampaignItem[]};
}
export async function saveCampaign(c:Campaign) {
  const {error}=await supabase.from("display_campaigns").upsert(c);
  if(error) throw error;
}
export async function saveItem(i:CampaignItem) {
  const {error}=await supabase.from("display_campaign_items").upsert(i);
  if(error) throw error;
}
export async function uploadArtwork(file:File):Promise<string> {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Use JPG, PNG ou WEBP.");
  if(file.size>10*1024*1024) throw new Error("Limite: 10 MB por arte.");
  const extensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
  const extension=extensions[file.type];
  const path=`${crypto.randomUUID()}.${extension}`;
  const {error}=await supabase.storage.from("campaign-artwork").upload(path,file,{contentType:file.type,upsert:false});
  if(error) throw error;
  return supabase.storage.from("campaign-artwork").getPublicUrl(path).data.publicUrl;
}
