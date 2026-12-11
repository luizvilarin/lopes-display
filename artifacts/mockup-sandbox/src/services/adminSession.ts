export async function adminRequest<T>(action:string,data?:unknown):Promise<T>{
 const res=await fetch("/api/admin",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,data})});
 const result=await res.json().catch(()=>({error:"Serviço administrativo indisponível."}));
 if(!res.ok)throw new Error(result.error||"Não foi possível completar a operação.");
 return result as T;
}
export const adminSession={
 login:(pin:string)=>adminRequest<{ok:boolean}>("login",{pin}),
 status:()=>adminRequest<{authorized:boolean}>("status"),
 logout:()=>adminRequest<{ok:boolean}>("logout"),
 changePin:(pin:string)=>adminRequest<{ok:boolean}>("pin.change",{pin})
};
