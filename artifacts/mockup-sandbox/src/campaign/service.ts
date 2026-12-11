import {supabase} from "@/lib/supabase";
import {adminRequest} from "@/services/adminSession";
import type {Campaign,CampaignItem} from "./model";

export async function loadCampaigns() {
  const [c,i]=await Promise.all([
    supabase.from("display_campaigns").select("*").order("position"),
    supabase.from("display_campaign_items").select("*").order("position")
  ]);
  if(c.error) throw c.error;
  if(i.error) throw i.error;
  return {campaigns:(c.data??[]) as Campaign[],items:(i.data??[]) as CampaignItem[]};
}
export const loadCampaignsAdmin=()=>adminRequest<{campaigns:Campaign[];items:CampaignItem[]}>("campaign.list");
export const saveCampaign=(c:Campaign)=>adminRequest<{ok:boolean}>("campaign.save",c);
export const saveItem=(i:CampaignItem)=>adminRequest<{ok:boolean}>("campaign.item.save",i);
export async function uploadArtwork(file:Blob):Promise<string> {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Use JPG, PNG ou WEBP.");
  if(file.size>10*1024*1024) throw new Error("Limite: 10 MB por arte.");
  const signed=await adminRequest<{path:string;token:string}>("artwork.upload",{type:file.type,size:file.size});
  const {error}=await supabase.storage.from("campaign-artwork").uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type,upsert:false});
  if(error)throw error;
  return supabase.storage.from("campaign-artwork").getPublicUrl(signed.path).data.publicUrl;
}
