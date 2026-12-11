import {useEffect,useState,type FormEvent} from "react";
import {Gift,Plus,CalendarDays,ImagePlus,Monitor,Save,LogOut} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {loadCampaigns,saveCampaign,saveItem,uploadArtwork} from "./service";
import {UNITS,brInput,fromBrInput,itemStatus,validWindow,type Campaign,type CampaignItem} from "./model";
import "./campaign-admin.css";

const dateField=(label:string,value:string,onChange:(v:string)=>void)=>
  <label>{label}<input type="datetime-local" value={brInput(value)} onChange={e=>onChange(fromBrInput(e.target.value))} required/></label>;
const errorMessage=(e:unknown)=>e && typeof e==="object" && "message" in e ? String(e.message) : String(e);
const isAdmin= (user: {app_metadata?:Record<string,unknown>}|null|undefined)=>user?.app_metadata?.lopes_campaign_admin===true;

export function CampaignAdmin({activeUnitId}:{activeUnitId:string}) {
  const [authorized,setAuthorized]=useState(false);
  const [checking,setChecking]=useState(true);
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");const [error,setError]=useState(false);
  const [campaigns,setCampaigns]=useState<Campaign[]>([]);const [items,setItems]=useState<CampaignItem[]>([]);
  const [selected,setSelected]=useState<Campaign|null>(null);const [draft,setDraft]=useState<CampaignItem|null>(null);
  const [file,setFile]=useState<File|null>(null);const [preview,setPreview]=useState("");
  const [filter,setFilter]=useState<"all"|"internal"|"product">("all");
  const [unit,setUnit]=useState(activeUnitId);
  const feedback=(s:string,fail=false)=>{setMessage(s);setError(fail);};
  useEffect(()=>{setUnit(activeUnitId);},[activeUnitId]);
  useEffect(()=>{
    let live=true;
    void supabase.auth.getSession().then(({data})=>{if(live){setAuthorized(isAdmin(data.session?.user));setChecking(false);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(live){setAuthorized(isAdmin(session?.user));setChecking(false);}});
    return ()=>{live=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    if(!file){setPreview("");return;}
    const url=URL.createObjectURL(file);setPreview(url);return ()=>URL.revokeObjectURL(url);
  },[file]);
  async function refresh(id?:string){
    const data=await loadCampaigns();setCampaigns(data.campaigns);setItems(data.items);
    setSelected(data.campaigns.find(c=>c.id===id)??data.campaigns[0]??null);
  }
  useEffect(()=>{
    if(!authorized){setSelected(null);setItems([]);setCampaigns([]);return;}
    setBusy(true);refresh().catch(e=>feedback("Não foi possível carregar campanhas. Confira a migração e a conexão. "+errorMessage(e),true)).finally(()=>setBusy(false));
  },[authorized]);
  async function login(e:FormEvent){e.preventDefault();setBusy(true);feedback("");
    try{const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;
      if(!isAdmin(data.user)){await supabase.auth.signOut();throw new Error("Sua conta não tem acesso ao módulo de campanhas.");}
      setPassword("");
    }catch(e){feedback(errorMessage(e),true);}finally{setBusy(false);}
  }
  async function persistCampaign(e:FormEvent){e.preventDefault();if(!selected||busy)return;
    if(!selected.title.trim()||!Number.isInteger(selected.position)||selected.position<0||!Number.isInteger(selected.repeat_every_cycles)||selected.repeat_every_cycles<1||selected.repeat_every_cycles>10||!validWindow(selected.starts_at,selected.ends_at)||!validWindow(selected.theme_starts_at,selected.theme_ends_at)){feedback("Confira o título e os dois períodos.",true);return;}
    setBusy(true);try{await saveCampaign({...selected,title:selected.title.trim()});await refresh(selected.id);feedback("Configuração salva. As TVs consultam a programação a cada 30 segundos.");}
    catch(e){feedback("Não foi possível salvar: "+errorMessage(e),true);}finally{setBusy(false);}
  }
  function newCampaign(){const now=new Date();const end=new Date(now.getTime()+7*86400000);
    setDraft(null);setFile(null);setSelected({id:crypto.randomUUID(),title:"Nova campanha",theme:"default",enabled:false,theme_enabled:false,starts_at:now.toISOString(),ends_at:end.toISOString(),theme_starts_at:now.toISOString(),theme_ends_at:end.toISOString(),position:Math.max(0,...campaigns.map(c=>c.position))+1,repeat_every_cycles:1});
  }
  function edit(i:CampaignItem){setDraft({...i,units:[...i.units]});setFile(null);feedback("");}
  function newItem(){if(!selected)return;edit({id:crypto.randomUUID(),campaign_id:selected.id,title:"",kind:"product",details:"",image_url:null,enabled:false,starts_at:selected.starts_at,ends_at:selected.ends_at,duration_seconds:15,position:Math.max(0,...items.filter(i=>i.campaign_id===selected.id).map(i=>i.position))+1,units:unit==="Todas"?[]:[unit]});}
  async function persistItem(e:FormEvent){e.preventDefault();if(!draft||!selected||busy)return;
    if(!draft.title.trim()||!validWindow(draft.starts_at,draft.ends_at)||!Number.isInteger(draft.duration_seconds)||draft.duration_seconds<3||draft.duration_seconds>120||!Number.isInteger(draft.position)||draft.position<0){feedback("Verifique título, vigência, duração (3–120 segundos) e ordem.",true);return;}
    if(draft.enabled&&!file&&!draft.image_url){feedback("Anexe a arte antes de ativar a publicação.",true);return;}
    if(Date.parse(draft.starts_at)<Date.parse(selected.starts_at)||Date.parse(draft.ends_at)>Date.parse(selected.ends_at)){feedback("A vigência do conteúdo deve estar dentro da vigência comercial da campanha.",true);return;}
    setBusy(true);try{const image=file?await uploadArtwork(file):draft.image_url;
      await saveItem({...draft,title:draft.title.trim(),image_url:image});await refresh(selected.id);
      setDraft(null);setFile(null);feedback("Publicação salva no banco de dados.");
    }catch(e){feedback("Não foi possível salvar: "+errorMessage(e),true);}finally{setBusy(false);}
  }
  const visible=items.filter(i=>i.campaign_id===selected?.id&&(filter==="all"||i.kind===filter)&&(unit==="Todas"||i.units.length===0||i.units.includes(unit))).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
  const patch=(p:Partial<Campaign>)=>setSelected(c=>c?{...c,...p}:c);
  const change=(p:Partial<CampaignItem>)=>setDraft(d=>d?{...d,...p}:d);
  return <div className="campaign-admin">
    <header><div><h1>Campanha Natal</h1><p>Identidade sazonal e programação comercial das TVs, sem alterar o placar.</p></div>{authorized&&<button className="ca-secondary" onClick={()=>void supabase.auth.signOut()}><LogOut size={16}/> Sair da sessão</button>}</header>
    {message&&<p role={error?"alert":"status"} className={error?"ca-error":"ca-success"}>{message}</p>}
    {checking?<p aria-live="polite">Verificando acesso…</p>:!authorized?<form className="ca-login ca-panel" onSubmit={login}>
      <h2>Gerenciamento de campanhas</h2><p>Entre com a conta de marketing autorizada para publicar nas quatro unidades.</p>
      <label>E-mail<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Senha<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="ca-primary" disabled={busy}>Entrar</button>
    </form>:<>
      <div className="ca-toolbar"><label>Campanha<select value={selected?.id??""} onChange={e=>{setSelected(campaigns.find(c=>c.id===e.target.value)??null);setDraft(null);setFile(null);}}>
        <option value="">Selecione</option>{selected&&!campaigns.some(c=>c.id===selected.id)&&<option value={selected.id}>Nova campanha (rascunho)</option>}
        {campaigns.map(c=><option value={c.id} key={c.id}>{c.title}</option>)}</select></label>
        <button className="ca-secondary" disabled={busy} onClick={newCampaign}><Plus size={17}/> Nova campanha</button></div>
      {selected&&<form className="ca-panel" onSubmit={persistCampaign}>
        <div className="ca-section-head"><h2><Gift size={21}/> Identidade e vigência</h2><span className="ca-tag">{selected.enabled?"Programação habilitada":"Programação pausada"}</span></div>
        <div className="ca-fields"><label>Nome<input required value={selected.title} onChange={e=>patch({title:e.target.value})}/></label>
          <label>Tema<select value={selected.theme} onChange={e=>patch({theme:e.target.value as Campaign["theme"]})}><option value="default">Institucional</option><option value="christmas">Natal Lopes</option></select></label>
          <label>Exibir a campanha a cada quantos ciclos?<input type="number" min={1} max={10} value={selected.repeat_every_cycles} required onChange={e=>patch({repeat_every_cycles:Number(e.target.value)})}/></label>
          <label>Prioridade (menor número primeiro)<input type="number" min={0} value={selected.position} required onChange={e=>patch({position:Number(e.target.value)})}/></label>
          {dateField("Início comercial",selected.starts_at,v=>patch({starts_at:v}))}{dateField("Fim comercial (exclusivo)",selected.ends_at,v=>patch({ends_at:v}))}
          {dateField("Início do tema",selected.theme_starts_at,v=>patch({theme_starts_at:v}))}{dateField("Fim do tema (exclusivo)",selected.theme_ends_at,v=>patch({theme_ends_at:v}))}
        </div>
        <div className="ca-toggles"><label><input type="checkbox" checked={selected.enabled} onChange={e=>patch({enabled:e.target.checked})}/> Habilitar programação comercial</label><label><input type="checkbox" checked={selected.theme_enabled} onChange={e=>patch({theme_enabled:e.target.checked})}/> Habilitar identidade sazonal</label></div>
        <p className="ca-hint">Horário de Goiânia. As duas opções são independentes. Ao expirar, o tema institucional retorna automaticamente.</p>
        <button className="ca-primary" disabled={busy}><Save size={16}/> Salvar configuração</button>
      </form>}
      {selected&&campaigns.some(c=>c.id===selected.id)&&<>
        <div className="ca-section-head ca-list-head"><div><h2>Programação da campanha</h2><p>As artes entram e saem do ciclo conforme a vigência.</p></div><button className="ca-primary" disabled={busy} onClick={newItem}><Plus size={18}/> Nova publicação</button></div>
        <div className="ca-toolbar"><div className="ca-segments" aria-label="Tipo de conteúdo">{(["all","internal","product"] as const).map(t=><button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t==="all"?"Todas":t==="internal"?"Campanha interna":"Empreendimentos"}</button>)}</div><label>Unidade<select value={unit} onChange={e=>setUnit(e.target.value)}><option value="Todas">Todas</option>{UNITS.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label></div>
        {draft&&<form className="ca-panel ca-editor" onSubmit={persistItem}>
          <div className="ca-section-head"><h2>{items.some(i=>i.id===draft.id)?"Editar publicação":"Nova publicação"}</h2><button type="button" className="ca-secondary" onClick={()=>{setDraft(null);setFile(null);}}>Cancelar</button></div>
          <div className="ca-edit-grid"><div>
            <div className="ca-preview">{(preview||draft.image_url)?<img src={preview||draft.image_url!} alt="Prévia da publicação na TV"/>:<div><Monitor size={32}/><p>Prévia 16:9</p><small>Selecione a arte original</small></div>}</div>
            <label className="ca-file"><ImagePlus size={17}/> Arquivo da campanha<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
            <p className="ca-hint">PNG, JPG ou WEBP até 10 MB. A TV preservará toda a imagem, sem cortar preços ou condições.</p>
          </div><div className="ca-fields">
            <label>Título<input value={draft.title} required onChange={e=>change({title:e.target.value})}/></label>
            <label>Tipo<select value={draft.kind} onChange={e=>change({kind:e.target.value as CampaignItem["kind"]})}><option value="internal">Interna Lopes</option><option value="product">Empreendimento</option></select></label>
            <label className="ca-wide">Observações internas<textarea value={draft.details} onChange={e=>change({details:e.target.value})} rows={3}/></label>
            {dateField("Início",draft.starts_at,v=>change({starts_at:v}))}{dateField("Fim (exclusivo)",draft.ends_at,v=>change({ends_at:v}))}
            <label>Segundos na TV<input type="number" min={3} max={120} required value={draft.duration_seconds} onChange={e=>change({duration_seconds:Number(e.target.value)})}/></label>
            <label>Ordem<input type="number" min={0} required value={draft.position} onChange={e=>change({position:Number(e.target.value)})}/></label>
            <fieldset className="ca-wide"><legend>Unidades (nenhuma selecionada = todas)</legend>{UNITS.map(u=><label key={u.id}><input type="checkbox" checked={draft.units.includes(u.id)} onChange={e=>change({units:e.target.checked?[...draft.units,u.id]:draft.units.filter(id=>id!==u.id)})}/>{u.name}</label>)}</fieldset>
            <label className="ca-wide ca-check"><input type="checkbox" checked={draft.enabled} onChange={e=>change({enabled:e.target.checked})}/> Publicação habilitada</label>
          </div></div>
          <button className="ca-primary" disabled={busy}><Save size={17}/> Salvar publicação</button>
        </form>}
        <div className="ca-list">{busy&&!visible.length?<p>Carregando programação…</p>:visible.length===0?<div className="ca-empty"><CalendarDays size={30}/><h3>Nenhuma publicação nesta seleção</h3><p>Crie uma publicação ou altere os filtros.</p></div>:visible.map(i=><button type="button" key={i.id} className="ca-item" onClick={()=>edit(i)} disabled={busy} aria-label={"Editar "+i.title}>
          <div className="ca-thumbnail">{i.image_url?<img src={i.image_url} alt=""/>:<ImagePlus size={26}/>}</div><div className="ca-item-title"><strong>{i.title}</strong><small>{i.kind==="internal"?"Interna Lopes":"Empreendimento"} · {i.units.length===0?"Todas as unidades":i.units.map(id=>UNITS.find(u=>u.id===id)?.name??id).join(", ")}</small><small>{brInput(i.starts_at).replace("T"," ")} até {brInput(i.ends_at).replace("T"," ")}</small></div><div className="ca-item-meta"><span className="ca-tag">{itemStatus(i,selected)}</span><small>{i.duration_seconds}s · Ordem {i.position}</small><span>Editar</span></div>
        </button>)}</div>
      </>}
    </>}
  </div>;
}
