import test from "node:test";
import assert from "node:assert/strict";
import {selectAvisos} from "../src/services/avisoModel.ts";
const base = {id:"a", titulo:"Novo aviso", imagem_url:"/art.png", ordem:1, duracao_segundos:8, ativo:true};
test("tabela vazia não ressuscita aviso antigo",()=>assert.deepEqual(selectAvisos([],undefined,true,"placar"),[]));
test("exclusão do último aviso deixa a lista vazia",()=>assert.deepEqual(selectAvisos([base].filter(a=>a.id!=="a"),"marista",true,"sinalizacao"),[]));
test("avisos inativos e de outras unidades não aparecem na TV",()=>{
 const rows=[{...base,id:"a",ativo:false},{...base,id:"b",unidade_id:"bueno"},{...base,id:"c",unidade_id:"Todas"},{...base,id:"d",unidade_id:"marista"}];
 assert.deepEqual(selectAvisos(rows,"marista",true).map(a=>a.id),["c","d"]);
});
test("respeita flags de destino e ordem sem alterar a lista original",()=>{
 const rows=[{...base,id:"b",ordem:2,exibir_placar:false},{...base,id:"a",ordem:1,exibir_sinalizacao:false}];
 assert.deepEqual(selectAvisos(rows,"marista",true,"placar").map(a=>a.id),["a"]);
 assert.deepEqual(selectAvisos(rows,"marista",true,"sinalizacao").map(a=>a.id),["b"]);
 assert.deepEqual(selectAvisos(rows,"marista",true,"avisos").map(a=>a.id),["a","b"]);
 assert.equal(rows[0].id,"b");
});
test("admin pode listar inativos",()=>assert.equal(selectAvisos([{...base,ativo:false}],undefined,false).length,1));
