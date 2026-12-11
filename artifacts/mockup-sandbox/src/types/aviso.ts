export interface Aviso {
  id: string;
  titulo: string;
  subtitulo?: string;
  imagem_url: string;
  unidade_id?: string; // "Todas" ou id específico da unidade
  imovel_id?: number | null; // Se atrelado a um produto
  imovel_titulo?: string; // Nome do produto atrelado para exibição rápida
  ordem: number;
  duracao_segundos: number;
  ativo: boolean;
  exibir_placar?: boolean;
  exibir_sinalizacao?: boolean;
  criado_em?: string;
}
