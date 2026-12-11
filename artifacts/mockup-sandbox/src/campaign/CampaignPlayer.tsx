import {useEffect,useRef,useState} from "react";
import type {ProgramItem} from "./model";
import "./seasonal.css";

export function CampaignPlayer({program,onFinishedCycle}:{program:ProgramItem[];onFinishedCycle?:()=>void}) {
  const [id,setId]=useState<string|undefined>(program[0]?.id);
  const [failed,setFailed]=useState<string[]>([]);
  const [round,setRound]=useState(0);
  const available=program.filter(i=>!failed.includes(i.id+":"+i.image_url));
  const item=available.find(i=>i.id===id)??available[0];
  const currentId=item?.id;
  const callback=useRef(onFinishedCycle);
  callback.current=onFinishedCycle;
  const list=useRef(available); list.current=available;
  useEffect(()=>{
    if(!item){if(callback.current) callback.current();return;}
    const timeout=window.setTimeout(()=>{
      const nextList=list.current;
      const index=nextList.findIndex(i=>i.id===currentId);
      if(index<0||index>=nextList.length-1){if(callback.current) callback.current();else {setId(nextList[0]?.id);setRound(r=>r+1);}}
      else setId(nextList[index+1]?.id);
    },Math.max(3,Math.min(120,item.duration_seconds))*1000);
    return ()=>clearTimeout(timeout);
  },[currentId,item?.image_url,item?.duration_seconds,available.length,round]);
  if(!item) return <div className="campaign-empty">Nenhuma campanha em exibição neste momento.</div>;
  return <section className="campaign-player" aria-label={item.title}>
    <img key={item.id+item.image_url} src={item.image_url!} alt={item.title} onError={()=>setFailed(prev=>[...prev,item.id+":"+item.image_url])}/>
    <div key={item.id+":"+item.duration_seconds+":"+round} className="campaign-progress" style={{animationDuration:`${item.duration_seconds}s`}}/>
  </section>;
}
