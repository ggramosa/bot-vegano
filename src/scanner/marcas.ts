import lista from "./data/marcas.json";

export interface Marca {
  nome: string;
  site: string;
  apelidos: string[];
}

export const MARCAS: Marca[] = lista;

const normalizarNome = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const BUSCA = MARCAS.map((marca) => ({
  marca,
  nomes: [marca.nome, ...marca.apelidos].map((n) => {
    const partes = normalizarNome(n).split(" ").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return new RegExp(`(?<![a-z0-9])${partes.join("\\s*")}(?![a-z0-9])`);
  }),
}));

/**
 * Marcas do catálogo Beleza Vegana Brasileira citadas num texto já normalizado.
 * O catálogo só tem marcas 100% veganas, então achar uma é uma boa notícia
 * mesmo que o OCR leia mal a lista de ingredientes.
 */
export function buscarMarcas(textoNormalizado: string): Marca[] {
  return BUSCA.filter(({ nomes }) => nomes.some((re) => re.test(textoNormalizado))).map((b) => b.marca);
}
