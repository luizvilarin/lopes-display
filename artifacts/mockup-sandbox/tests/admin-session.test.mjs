import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
const stubURL="data:text/javascript,"+encodeURIComponent("export const createClient = (...args) => globalThis.__lopesFakeClient(...args);");
registerHooks({resolve(specifier,context,next){return specifier==="@supabase/supabase-js"?{url:stubURL,shortCircuit:true}:next(specifier,context)}});
const {default:handler}=await import("../api/admin.js");
const {adminSession,adminRequest}=await import("../src/services/adminSession.ts");
const origin="https://test.example.invalid";
process.env.SUPABASE_URL="https://example.invalid";
process.env.SUPABASE_SERVICE_ROLE_KEY="test-only-placeholder";
const calls=[];
let loginResult="ok",sessionResult=null;
globalThis.__lopesFakeClient=()=>({
 rpc:async(name,args)=>{calls.push({action:"rpc",name,args});return {data:loginResult,error:null};},
 from:table=>{
  calls.push({action:"table",table});
  const query={select:()=>query,eq:()=>query,gt:()=>query,maybeSingle:async()=>({data:sessionResult,error:null})};
  return query;
 }
});
function request(action,data,options={}){
 const req={method:"POST",headers:{origin,host:"test.example.invalid","content-type":"application/json",...options.headers},body:{action,data}};
 const response={statusCode:0,headers:{},body:null,status(n){this.statusCode=n;return this},json(v){this.body=v;return this},setHeader(k,v){this.headers[k]=v}};
 return handler(req,response).then(()=>response);
}
test("login válido usa apenas uma sessão protegida, sem retornar PIN",async()=>{
 const response=await request("login",{pin:"123456"});
 assert.equal(response.statusCode,200);
 assert.deepEqual(response.body,{ok:true});
 assert.match(response.headers["Set-Cookie"],/^__Host-lopes-admin=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict/);
 const rpc=calls.find(c=>c.action==="rpc");
 assert.equal(rpc.name,"display_admin_login");
 assert.match(rpc.args.p_token_hash,/^[a-f0-9]{64}$/);
 assert.notEqual(rpc.args.p_token_hash,response.headers["Set-Cookie"].split("=")[1].split(";")[0]);
});
test("PIN incorreto ou limitado não cria cookie",async()=>{
 loginResult="invalid";
 const bad=await request("login",{pin:"123456"});
 assert.equal(bad.statusCode,401);assert.equal(bad.headers["Set-Cookie"],undefined);
 loginResult="limited";
 const limited=await request("login",{pin:"123456"});
 assert.equal(limited.statusCode,429);assert.equal(limited.headers["Set-Cookie"],undefined);
 loginResult="ok";
});
test("sem sessão, publicação e exclusão são recusadas",async()=>{
 const before=calls.length;
 assert.equal((await request("campaign.save",{id:"test"})).statusCode,401);
 assert.equal((await request("avisos.delete",{id:"test"})).statusCode,401);
 assert.equal(calls.length,before);
});
test("origem diferente é recusada",async()=>{
 assert.equal((await request("login",{pin:"123456"},{headers:{origin:"https://other.example.invalid"}})).statusCode,403);
});
test("estado da sessão não confia em localStorage",async()=>{
 assert.deepEqual((await request("status")).body,{authorized:false});
 sessionResult={token_hash:"test"};
 assert.deepEqual((await request("status",undefined,{headers:{cookie:"__Host-lopes-admin="+"a".repeat(64)}})).body,{authorized:true});
 sessionResult=null;
});
test("cliente usa o mesmo endpoint para login e campanha",async()=>{
 const original=globalThis.fetch;let received;
 globalThis.fetch=async(url,options)=>{received={url,options};return{ok:true,json:async()=>({ok:true})}};
 try{
  await adminSession.login("123456");assert.equal(received.url,"/api/admin");assert.equal(received.options.credentials,"same-origin");
  await adminRequest("campaign.save",{id:"a"});assert.equal(JSON.parse(received.options.body).action,"campaign.save");
 } finally{globalThis.fetch=original;}
});
