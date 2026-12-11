import React, { useState, useEffect, useRef } from "react";
import { avisoService } from "@/services/avisoService";
import { placarService, type Imovel } from "@/services/placarService";
import type { Aviso } from "@/types/aviso";
import type { Unidade } from "@/types/placar";
import { extractSlidesFromPdf, type PdfSlide } from "@/services/pdfService";
import { Icons } from "@/components/common/Icons";

interface AvisosAdminProps {
  activeUnitId?: string;
}

export function AvisosAdmin({ activeUnitId }: AvisosAdminProps) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [imoveis, setImoveis] = useState<Imovel[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Modais
  const [showNovoModal, setShowNovoModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [editingAviso, setEditingAviso] = useState<Aviso | null>(null);

  // Estado do formulário de novo aviso
  const [formTitulo, setFormTitulo] = useState("");
  const [formSubtitulo, setFormSubtitulo] = useState("");
  const [formImagemUrl, setFormImagemUrl] = useState("");
  const [formUnidadeId, setFormUnidadeId] = useState(activeUnitId || "Todas");
  const [formImovelId, setFormImovelId] = useState<string>("none");
  const [formDuracao, setFormDuracao] = useState(8);
  const [formAtivo, setFormAtivo] = useState(true);

  // Estado do processador de PDF
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfProgress, setPdfProgress] = useState({ current: 0, total: 0 });
  const [pdfSlides, setPdfSlides] = useState<PdfSlide[]>([]);
  const [pdfTituloBase, setPdfTituloBase] = useState("");
  const [pdfTargetProduct, setPdfTargetProduct] = useState<string>("none");
  const [pdfTargetUnit, setPdfTargetUnit] = useState(activeUnitId || "Todas");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [avisosList, imovList, unitList] = await Promise.all([
        avisoService.getAvisos(activeUnitId === "Todas" ? undefined : activeUnitId),
        placarService.getImoveis(activeUnitId === "Todas" ? undefined : activeUnitId),
        placarService.getUnidades()
      ]);
      setAvisos(avisosList);
      setImoveis(imovList);
      setUnidades(unitList);
    } catch (e) {
      console.error("Erro ao carregar dados de avisos:", e);
      setAvisos([]);
      setLoadError("Não foi possível carregar os avisos. Confira a migração patch_avisos.sql e a conexão ao Supabase.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeUnitId]);

  // Manipulação de imagem do aviso
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setFormImagemUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSalvarAviso = async () => {
    if (!formTitulo.trim() || !formImagemUrl.trim()) {
      alert("Por favor, preencha o título e selecione uma imagem para o aviso.");
      return;
    }

    const imovelSelecionado = formImovelId !== "none" ? imoveis.find(i => i.id === Number(formImovelId)) : null;

    try {
      if (editingAviso) {
        await avisoService.updateAviso(editingAviso.id, {
          titulo: formTitulo.trim(),
          subtitulo: formSubtitulo.trim(),
          imagem_url: formImagemUrl.trim(),
          unidade_id: formUnidadeId,
          imovel_id: imovelSelecionado ? imovelSelecionado.id : null,
          imovel_titulo: imovelSelecionado ? imovelSelecionado.title : undefined,
          duracao_segundos: Number(formDuracao) || 8,
          ativo: formAtivo
        });
      } else {
        const nextOrdem = avisos.length > 0 ? Math.max(...avisos.map(a => a.ordem)) + 1 : 1;
        await avisoService.saveAviso({
          titulo: formTitulo.trim(),
          subtitulo: formSubtitulo.trim(),
          imagem_url: formImagemUrl.trim(),
          unidade_id: formUnidadeId,
          imovel_id: imovelSelecionado ? imovelSelecionado.id : null,
          imovel_titulo: imovelSelecionado ? imovelSelecionado.title : undefined,
          ordem: nextOrdem,
          duracao_segundos: Number(formDuracao) || 8,
          ativo: formAtivo,
          exibir_placar: true,
          exibir_sinalizacao: true
        });
      }

      setShowNovoModal(false);
      setEditingAviso(null);
      resetForm();
      loadData();
    } catch (e: any) {
      alert("Erro ao gravar aviso: " + (e?.message || e));
    }
  };

  const handleEditar = (aviso: Aviso) => {
    setEditingAviso(aviso);
    setFormTitulo(aviso.titulo);
    setFormSubtitulo(aviso.subtitulo || "");
    setFormImagemUrl(aviso.imagem_url);
    setFormUnidadeId(aviso.unidade_id || "Todas");
    setFormImovelId(aviso.imovel_id ? String(aviso.imovel_id) : "none");
    setFormDuracao(aviso.duracao_segundos || 8);
    setFormAtivo(aviso.ativo);
    setShowNovoModal(true);
  };

  const handleToggleAtivo = async (aviso: Aviso) => {
    try {
      await avisoService.updateAviso(aviso.id, { ativo: !aviso.ativo });
      loadData();
    } catch (e) {
      alert("Não foi possível alterar o aviso: " + (e instanceof Error ? e.message : String((e as {message?: string})?.message || e)));
    }
  };

  const handleExcluir = async (id: string) => {
    if (confirm("Tem certeza que deseja remover este aviso da TV?")) {
      try {
        await avisoService.deleteAviso(id);
        loadData();
      } catch (e) {
        alert("Não foi possível remover o aviso: " + (e instanceof Error ? e.message : String((e as {message?: string})?.message || e)));
      }
    }
  };

  const handleMover = async (index: number, direction: "up" | "down") => {
    const newIdx = direction === "up" ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= avisos.length) return;

    const listCopy = [...avisos];
    const [moved] = listCopy.splice(index, 1);
    listCopy.splice(newIdx, 0, moved);

    try {
      await avisoService.reorderAvisos(listCopy);
    } catch (e) {
      alert("Não foi possível reordenar: " + (e instanceof Error ? e.message : String((e as {message?: string})?.message || e)));
    } finally {
      await loadData();
    }
  };

  const resetForm = () => {
    setFormTitulo("");
    setFormSubtitulo("");
    setFormImagemUrl("");
    setFormUnidadeId(activeUnitId || "Todas");
    setFormImovelId("none");
    setFormDuracao(8);
    setFormAtivo(true);
    setEditingAviso(null);
  };

  // ─── Processamento de PDF ───────────────────────────────────────────────────
  const handlePdfUpload = async (file: File) => {
    setPdfFile(file);
    setPdfTituloBase(file.name.replace(/\.[^/.]+$/, ""));
    setPdfLoading(true);
    setPdfProgress({ current: 0, total: 0 });

    try {
      const slides = await extractSlidesFromPdf(file, (curr, tot) => {
        setPdfProgress({ current: curr, total: tot });
      });
      setPdfSlides(slides);
    } catch (err: any) {
      alert("Erro ao ler PDF: " + (err?.message || "Arquivo inválido"));
      setPdfFile(null);
    } finally {
      setPdfLoading(false);
    }
  };

  const handleImportarPdfComoAvisos = async () => {
    if (pdfSlides.length === 0) return;
    setPdfLoading(true);

    try {
      let currentMaxOrdem = avisos.length > 0 ? Math.max(...avisos.map(a => a.ordem)) : 0;
      const imovelSel = pdfTargetProduct !== "none" ? imoveis.find(i => i.id === Number(pdfTargetProduct)) : null;

      for (const slide of pdfSlides) {
        currentMaxOrdem++;
        await avisoService.saveAviso({
          titulo: `${pdfTituloBase || "Apresentação"} - Pág. ${slide.pageNumber}`,
          subtitulo: imovelSel ? `Lâmina: ${imovelSel.title}` : `Página ${slide.pageNumber} de ${pdfSlides.length}`,
          imagem_url: slide.dataUrl,
          unidade_id: pdfTargetUnit,
          imovel_id: imovelSel ? imovelSel.id : null,
          imovel_titulo: imovelSel ? imovelSel.title : undefined,
          ordem: currentMaxOrdem,
          duracao_segundos: 8,
          ativo: true,
          exibir_placar: true,
          exibir_sinalizacao: true
        });
      }

      alert(`Sucesso! ${pdfSlides.length} slides extraídos do PDF foram adicionados à rotação da TV!`);
      setShowPdfModal(false);
      setPdfSlides([]);
      setPdfFile(null);
      loadData();
    } catch (err: any) {
      alert("Erro ao importar slides: " + (err?.message || err));
    } finally {
      setPdfLoading(false);
    }
  };

  const handleVincularPdfAoProduto = async () => {
    if (pdfSlides.length === 0 || pdfTargetProduct === "none") {
      alert("Selecione um produto para vincular as páginas do PDF à galeria.");
      return;
    }

    const produto = imoveis.find(i => i.id === Number(pdfTargetProduct));
    if (!produto) return;

    setPdfLoading(true);
    try {
      const novasFotos = pdfSlides.map(s => s.dataUrl);
      const galeriaAtual = Array.isArray(produto.gallery) ? produto.gallery : [];
      const galeriaAtualizada = [...galeriaAtual, ...novasFotos];

      await placarService.saveImovel({
        id: produto.id,
        gallery: galeriaAtualizada
      });

      alert(`Perfeito! ${pdfSlides.length} lâminas do PDF foram anexadas à galeria do produto "${produto.title}".`);
      setShowPdfModal(false);
      setPdfSlides([]);
      setPdfFile(null);
    } catch (err: any) {
      alert("Erro ao vincular ao produto: " + (err?.message || err));
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div style={{ padding: "0 4px", fontFamily: "'DM Sans', sans-serif" }}>
      {/* Top Header & Actions */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24, flexWrap: "wrap", gap: 16 }}>
        <div>
          <h2 style={{ fontFamily: "'Barlow', sans-serif", fontSize: 24, fontWeight: 800, color: "#fff", margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ color: "#E30613" }}>📢</span> Avisos & Telões Flexíveis
          </h2>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, margin: "4px 0 0" }}>
            Crie anúncios, comunicados corporativos, banners de eventos ou lâminas de lançamentos que passam nas TVs.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => { setShowPdfModal(true); setPdfSlides([]); setPdfFile(null); }}
            className="btn"
            style={{
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "#fff",
              padding: "10px 18px",
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer"
            }}
          >
            <span>📄</span> Ler e Importar PDF
          </button>

          <button
            onClick={() => { resetForm(); setShowNovoModal(true); }}
            className="btn btn-accent"
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer"
            }}
          >
            <Icons.Plus size={16} /> Novo Aviso / Banner
          </button>
        </div>
      </div>

      {/* Grid / Lista de Avisos Cadastrados */}
      <p style={{ color: "rgba(255,255,255,.65)", fontSize: 13, marginBottom: 14 }}>Para criar, editar ou excluir avisos, entre com a conta de marketing na aba Campanha Natal.</p>
      {loadError && <div role="alert" style={{ color: "#ffb4b4", padding: 12, background: "#421923", borderRadius: 8, marginBottom: 14 }}>{loadError}</div>}
      {loading ? (
        <div style={{ padding: 40, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Carregando avisos...</div>
      ) : avisos.length === 0 ? (
        <div style={{ padding: 48, background: "rgba(255,255,255,0.02)", border: "1px dashed rgba(255,255,255,0.15)", borderRadius: 16, textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🖼️</div>
          <h3 style={{ color: "#fff", fontSize: 16, fontWeight: 700, margin: "0 0 6px" }}>Nenhum aviso ou comunicado cadastrado</h3>
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13, margin: "0 0 16px" }}>
            Adicione uma imagem avulsa de aviso ou importe uma lâmina em PDF para começar a exibir nas TVs.
          </p>
          <button onClick={() => setShowNovoModal(true)} className="btn btn-accent" style={{ padding: "8px 16px", borderRadius: 8, fontSize: 12 }}>
            + Adicionar Primeiro Aviso
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {avisos.map((aviso, idx) => (
            <div
              key={aviso.id}
              style={{
                background: aviso.ativo ? "#14141C" : "#0D0D12",
                border: `1px solid ${aviso.ativo ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.04)"}`,
                borderRadius: 14,
                padding: "14px 18px",
                display: "flex",
                alignItems: "center",
                gap: 16,
                opacity: aviso.ativo ? 1 : 0.6,
                transition: "all 200ms ease"
              }}
            >
              {/* Controles de Ordem */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                <button
                  disabled={idx === 0}
                  onClick={() => handleMover(idx, "up")}
                  style={{
                    background: "none", border: "none", color: idx === 0 ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.6)",
                    cursor: idx === 0 ? "default" : "pointer", padding: 2
                  }}
                  title="Subir na ordem"
                >
                  ▲
                </button>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#E30613", fontFamily: "'Barlow', sans-serif" }}>
                  #{aviso.ordem || idx + 1}
                </span>
                <button
                  disabled={idx === avisos.length - 1}
                  onClick={() => handleMover(idx, "down")}
                  style={{
                    background: "none", border: "none", color: idx === avisos.length - 1 ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.6)",
                    cursor: idx === avisos.length - 1 ? "default" : "pointer", padding: 2
                  }}
                  title="Descer na ordem"
                >
                  ▼
                </button>
              </div>

              {/* Thumbnail da Imagem */}
              <div style={{ width: 120, height: 68, borderRadius: 10, overflow: "hidden", background: "#000", border: "1px solid rgba(255,255,255,0.1)", flexShrink: 0 }}>
                <img src={aviso.imagem_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>

              {/* Informações do Aviso */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                  <h4 style={{ color: "#fff", fontSize: 15, fontWeight: 700, margin: 0, fontFamily: "'Barlow', sans-serif" }}>
                    {aviso.titulo}
                  </h4>
                  <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)", fontWeight: 700 }}>
                    {aviso.duracao_segundos || 8}s na TV
                  </span>
                  {aviso.unidade_id && aviso.unidade_id !== "Todas" ? (
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: "rgba(227,6,19,0.15)", color: "#ff6b6b", fontWeight: 700 }}>
                      Unidade: {aviso.unidade_id.toUpperCase()}
                    </span>
                  ) : (
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: "rgba(34,197,94,0.15)", color: "#4ade80", fontWeight: 700 }}>
                      Todas as Unidades
                    </span>
                  )}
                  {aviso.imovel_titulo && (
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: "rgba(147,51,234,0.15)", color: "#c084fc", fontWeight: 700 }}>
                      🔗 Produto: {aviso.imovel_titulo}
                    </span>
                  )}
                </div>
                {aviso.subtitulo && (
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {aviso.subtitulo}
                  </p>
                )}
              </div>

              {/* Ações */}
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {/* Switch Ativo/Inativo */}
                <button
                  onClick={() => handleToggleAtivo(aviso)}
                  style={{
                    background: aviso.ativo ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.06)",
                    border: `1px solid ${aviso.ativo ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.1)"}`,
                    color: aviso.ativo ? "#4ade80" : "rgba(255,255,255,0.4)",
                    padding: "6px 12px",
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  {aviso.ativo ? "● Ativo no Telão" : "○ Pausado"}
                </button>

                <button
                  onClick={() => handleEditar(aviso)}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "#fff",
                    padding: "6px 10px",
                    borderRadius: 8,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                  title="Editar dados"
                >
                  ✏️
                </button>

                <button
                  onClick={() => handleExcluir(aviso.id)}
                  style={{
                    background: "rgba(239,68,68,0.1)",
                    border: "1px solid rgba(239,68,68,0.2)",
                    color: "#f87171",
                    padding: "6px 10px",
                    borderRadius: 8,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                  title="Excluir aviso"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Modal de Novo/Editar Aviso ─── */}
      {showNovoModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(10px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#111118", width: "100%", maxWidth: 540, borderRadius: 20, border: "1px solid rgba(255,255,255,0.1)", padding: 28, boxShadow: "0 24px 64px rgba(0,0,0,0.7)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#fff", fontFamily: "'Barlow', sans-serif" }}>
                {editingAviso ? "Editar Aviso / Imagem" : "Adicionar Novo Aviso / Imagem"}
              </h3>
              <button onClick={() => setShowNovoModal(false)} style={{ background: "none", border: "none", color: "#888", fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                  Título do Aviso / Evento *
                </label>
                <input
                  type="text"
                  value={formTitulo}
                  onChange={e => setFormTitulo(e.target.value)}
                  placeholder="Ex: Reunião Geral do Pódio, Alerta de Treinamento, etc."
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                  Subtítulo / Informação Complementar
                </label>
                <input
                  type="text"
                  value={formSubtitulo}
                  onChange={e => setFormSubtitulo(e.target.value)}
                  placeholder="Ex: Data, Horário, Local ou instrução para o time"
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }}
                />
              </div>

              {/* Upload de Imagem */}
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                  Imagem do Banner / Cartaz *
                </label>
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input
                    type="text"
                    value={formImagemUrl}
                    onChange={e => setFormImagemUrl(e.target.value)}
                    placeholder="URL direta da imagem ou faça upload ao lado ->"
                    style={{ flex: 1, padding: "10px 14px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                  />
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleImageFileChange}
                    style={{ display: "none" }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ padding: "10px 14px", borderRadius: 8, background: "#E30613", border: "none", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
                  >
                    📁 Upload Imagem
                  </button>
                </div>
                {formImagemUrl && (
                  <div style={{ width: "100%", height: 140, borderRadius: 8, overflow: "hidden", background: "#000", border: "1px solid rgba(255,255,255,0.1)" }}>
                    <img src={formImagemUrl} alt="Preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                  </div>
                )}
              </div>

              {/* Unidade & Atrelar Produto */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                    Unidade Exibidora
                  </label>
                  <select
                    value={formUnidadeId}
                    onChange={e => setFormUnidadeId(e.target.value)}
                    style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                  >
                    <option value="Todas">Todas as Unidades (Geral)</option>
                    {unidades.map(u => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                    Atrelar a Produto (Opcional)
                  </label>
                  <select
                    value={formImovelId}
                    onChange={e => setFormImovelId(e.target.value)}
                    style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                  >
                    <option value="none">— Independente (Sem produto) —</option>
                    {imoveis.map(i => (
                      <option key={i.id} value={String(i.id)}>{i.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Duração & Ativo */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 6 }}>
                    Tempo de Exibição na TV (s)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={formDuracao}
                    onChange={e => setFormDuracao(Number(e.target.value))}
                    style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14 }}
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 20 }}>
                  <input
                    type="checkbox"
                    id="formAtivoCheck"
                    checked={formAtivo}
                    onChange={e => setFormAtivo(e.target.checked)}
                    style={{ width: 18, height: 18, cursor: "pointer" }}
                  />
                  <label htmlFor="formAtivoCheck" style={{ color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                    Ativar imediatamente na TV
                  </label>
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <button
                  onClick={() => setShowNovoModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSalvarAviso}
                  className="btn btn-accent"
                  style={{ flex: 2, padding: "12px", borderRadius: 10, fontWeight: 700, cursor: "pointer" }}
                >
                  {editingAviso ? "Gravar Alterações" : "Salvar Aviso"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal de Leitor e Conversor de PDF ─── */}
      {showPdfModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#111118", width: "100%", maxWidth: 760, borderRadius: 20, border: "1px solid rgba(255,255,255,0.12)", padding: 28, maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 64px rgba(0,0,0,0.8)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#fff", fontFamily: "'Barlow', sans-serif", display: "flex", alignItems: "center", gap: 8 }}>
                  <span>📄</span> Leitor e Conversor de PDF para Telão
                </h3>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, margin: "2px 0 0" }}>
                  Carregue um arquivo PDF de apresentação ou lâmina de produto. Cada página será convertida em um slide de alta definição para a TV.
                </p>
              </div>
              <button onClick={() => setShowPdfModal(false)} style={{ background: "none", border: "none", color: "#888", fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, paddingRight: 4 }}>
              {/* Dropzone / Upload do Arquivo PDF */}
              {!pdfFile && (
                <div
                  onClick={() => pdfInputRef.current?.click()}
                  style={{
                    border: "2px dashed rgba(227,6,19,0.5)",
                    borderRadius: 16,
                    padding: "40px 20px",
                    textAlign: "center",
                    cursor: "pointer",
                    background: "rgba(227,6,19,0.03)",
                    transition: "all 200ms ease"
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(227,6,19,0.08)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(227,6,19,0.03)"; }}
                >
                  <input
                    type="file"
                    ref={pdfInputRef}
                    accept="application/pdf"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) handlePdfUpload(f);
                    }}
                    style={{ display: "none" }}
                  />
                  <div style={{ fontSize: 44, marginBottom: 8 }}>📑</div>
                  <div style={{ color: "#fff", fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                    Clique para selecionar um arquivo PDF
                  </div>
                  <div style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>
                    Ou arraste o PDF para cá (apresentações, lâminas de lançamentos, comunicados)
                  </div>
                </div>
              )}

              {/* Progresso de Extração */}
              {pdfLoading && (
                <div style={{ padding: 30, background: "rgba(255,255,255,0.04)", borderRadius: 12, textAlign: "center" }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>⚙️ Processando PDF...</div>
                  <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, margin: "0 0 12px" }}>
                    Renderizando páginas em alta definição: {pdfProgress.current} de {pdfProgress.total}
                  </p>
                  <div style={{ width: "100%", height: 8, background: "rgba(255,255,255,0.1)", borderRadius: 4, overflow: "hidden" }}>
                    <div
                      style={{
                        height: "100%",
                        background: "#E30613",
                        width: `${pdfProgress.total ? (pdfProgress.current / pdfProgress.total) * 100 : 0}%`,
                        transition: "width 200ms ease"
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Visualização dos Slides Extraídos */}
              {pdfSlides.length > 0 && !pdfLoading && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <span style={{ color: "#4ade80", fontWeight: 700, fontSize: 13 }}>
                      ✓ {pdfSlides.length} páginas convertidas com sucesso
                    </span>
                    <button
                      onClick={() => { setPdfSlides([]); setPdfFile(null); }}
                      style={{ background: "none", border: "none", color: "#f87171", fontSize: 12, cursor: "pointer" }}
                    >
                      Trocar Arquivo PDF
                    </button>
                  </div>

                  {/* Grid de Miniaturas */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10, maxHeight: 220, overflowY: "auto", padding: 8, background: "#0a0a0f", borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", marginBottom: 16 }}>
                    {pdfSlides.map(s => (
                      <div key={s.pageNumber} style={{ borderRadius: 8, overflow: "hidden", position: "relative", border: "1px solid rgba(255,255,255,0.1)", background: "#000", aspectRatio: "16/9" }}>
                        <img src={s.dataUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                        <span style={{ position: "absolute", bottom: 4, right: 6, background: "rgba(0,0,0,0.75)", color: "#fff", fontSize: 10, padding: "1px 5px", borderRadius: 4, fontWeight: 700 }}>
                          Pág. {s.pageNumber}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Configurações da Importação */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 4 }}>
                        Título Base dos Slides
                      </label>
                      <input
                        type="text"
                        value={pdfTituloBase}
                        onChange={e => setPdfTituloBase(e.target.value)}
                        placeholder="Ex: Lançamento Reserva Bueno"
                        style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 4 }}>
                        Unidade de Exibição
                      </label>
                      <select
                        value={pdfTargetUnit}
                        onChange={e => setPdfTargetUnit(e.target.value)}
                        style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                      >
                        <option value="Todas">Todas as Unidades (Geral)</option>
                        {unidades.map(u => (
                          <option key={u.id} value={u.id}>{u.nome}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Opção de vincular a produto */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", marginBottom: 4 }}>
                      Atrelar a Produto Imobiliário (Opcional)
                    </label>
                    <select
                      value={pdfTargetProduct}
                      onChange={e => setPdfTargetProduct(e.target.value)}
                      style={{ width: "100%", padding: "10px", borderRadius: 8, background: "#1C1C24", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13 }}
                    >
                      <option value="none">— Nenhum produto específico (Aviso independente) —</option>
                      {imoveis.map(i => (
                        <option key={i.id} value={String(i.id)}>{i.title}</option>
                      ))}
                    </select>
                  </div>

                  {/* Botões de Ação */}
                  <div style={{ display: "flex", gap: 12 }}>
                    <button
                      onClick={handleImportarPdfComoAvisos}
                      className="btn btn-accent"
                      style={{ flex: 1, padding: "12px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                      <span>📺</span> Importar como Slides para o Telão
                    </button>

                    {pdfTargetProduct !== "none" && (
                      <button
                        onClick={handleVincularPdfAoProduto}
                        style={{
                          flex: 1,
                          padding: "12px",
                          borderRadius: 10,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: "pointer",
                          background: "rgba(147,51,234,0.2)",
                          border: "1px solid rgba(147,51,234,0.4)",
                          color: "#c084fc",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8
                        }}
                      >
                        <span>🔗</span> Anexar à Galeria do Produto
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

