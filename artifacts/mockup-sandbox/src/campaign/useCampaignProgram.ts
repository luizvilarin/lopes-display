import {useEffect,useMemo,useState} from "react";
import {getProgram,getTheme,type Campaign,type CampaignItem} from "./model";
import {loadCampaigns} from "./service";

export function useCampaignProgram(unit:string) {
  const [data,setData]=useState<{campaigns:Campaign[];items:CampaignItem[]}>({campaigns:[],items:[]});
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{
    let cancelled=false, pending=false;
    const refresh=async()=>{
      if(pending) return; pending=true;
      try {const result=await loadCampaigns(); if(!cancelled) setData(result);}
      catch { /* migration missing or outage: never interrupt legacy playback; last known entries still expire locally */ }
      finally {pending=false;}
    };
    void refresh();
    const sync=window.setInterval(refresh,30000);
    const clock=window.setInterval(()=>setNow(Date.now()),1000);
    const visible=()=>{if(!document.hidden) void refresh();};
    document.addEventListener("visibilitychange",visible);
    return ()=>{cancelled=true;clearInterval(sync);clearInterval(clock);document.removeEventListener("visibilitychange",visible);};
  },[]);
  const program=useMemo(()=>getProgram(data.campaigns,data.items,unit,now),[data,unit,now]);
  return {program,theme:getTheme(data.campaigns,now)};
}
