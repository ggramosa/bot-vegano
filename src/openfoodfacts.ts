/**
 * Busca produtos no Open Food Facts, a base aberta de rótulos preenchida por
 * voluntários. Só leitura, sem chave de API.
 *
 * - Por nome: Search-a-licious (search.openfoodfacts.org), filtrando produtos
 *   vendidos no Brasil. A busca por texto da API v2 não existe mais.
 * - Por código de barras: API v2 de produto.
 *
 * Limites da base: 10 buscas e 15 leituras de produto por minuto por IP.
 */

export interface Produto {
  codigo: string;
  nome: string;
  marcas: string[];
  /** Lista de ingredientes como foi digitada na base. Vazia quando ninguém preencheu. */
  ingredientes: string;
  /** Link da página do produto no Open Food Facts. */
  link: string;
}

export interface Busca {
  /** Produtos encontrados, os com lista de ingredientes primeiro. */
  produtos: Produto[];
  total: number;
}

export type Buscador = typeof fetch;

const CAMPOS = "code,product_name,product_name_pt,brands,ingredients_text,ingredients_text_pt";
const BUSCA = "https://search.openfoodfacts.org/search";
const PRODUTO = "https://world.openfoodfacts.org/api/v2/product/";

export class ErroOpenFoodFacts extends Error {}

const cabecalhos = () => ({
  "User-Agent": `BotVegano/1.0 (${process.env.CONTATO ?? "https://github.com/ggramosa/bot-vegano"})`,
  Accept: "application/json",
});

/** "xx:Arcor" vira "Arcor". O Search-a-licious devolve as marcas com prefixo de idioma. */
const limparMarca = (m: string) => m.replace(/^[a-z]{2}:/, "").trim();

function paraProduto(bruto: Record<string, unknown>): Produto {
  const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const marcas = Array.isArray(bruto.brands)
    ? bruto.brands.map(String)
    : texto(bruto.brands).split(",");
  const codigo = texto(bruto.code);
  return {
    codigo,
    nome: texto(bruto.product_name_pt) || texto(bruto.product_name) || "Produto sem nome",
    marcas: [...new Set(marcas.map(limparMarca).filter(Boolean))],
    ingredientes: texto(bruto.ingredients_text_pt) || texto(bruto.ingredients_text),
    link: `https://br.openfoodfacts.org/produto/${codigo}`,
  };
}

async function pedir(url: string, buscador: Buscador): Promise<Record<string, unknown> | null> {
  let resposta: Response;
  try {
    resposta = await buscador(url, { headers: cabecalhos(), signal: AbortSignal.timeout(10_000) });
  } catch (erro) {
    throw new ErroOpenFoodFacts(`Open Food Facts não respondeu: ${(erro as Error).message}`);
  }
  if (resposta.status === 404) return null;
  if (!resposta.ok) throw new ErroOpenFoodFacts(`Open Food Facts respondeu ${resposta.status}`);
  return (await resposta.json()) as Record<string, unknown>;
}

export async function buscarPorNome(nome: string, buscador: Buscador = fetch): Promise<Busca> {
  // Aspas e dois-pontos têm significado na sintaxe de busca; o nome entra como texto simples
  const termos = nome.replace(/["():\\]/g, " ").replace(/\s+/g, " ").trim();
  const params = new URLSearchParams({
    q: `${termos} countries:"en:brazil"`,
    langs: "pt",
    page_size: "8",
    fields: CAMPOS,
  });
  const json = await pedir(`${BUSCA}?${params}`, buscador);
  const hits = Array.isArray(json?.hits) ? (json.hits as Record<string, unknown>[]) : [];
  const produtos = hits.map(paraProduto);
  // sort é estável: dentro de cada grupo, fica a ordem de relevância da busca
  produtos.sort((a, b) => Number(!a.ingredientes) - Number(!b.ingredientes));
  return { produtos, total: typeof json?.count === "number" ? json.count : produtos.length };
}

export async function buscarPorCodigo(codigo: string, buscador: Buscador = fetch): Promise<Produto | null> {
  const json = await pedir(`${PRODUTO}${encodeURIComponent(codigo)}?fields=${CAMPOS}`, buscador);
  if (!json || json.status !== 1 || typeof json.product !== "object" || !json.product) return null;
  return paraProduto({ code: codigo, ...(json.product as Record<string, unknown>) });
}

/** Códigos de barras de produto (EAN-8, UPC-A, EAN-13, GTIN-14), com o dígito verificador certo. */
export function ehCodigoDeBarras(texto: string): boolean {
  const s = texto.replace(/[\s.-]/g, "");
  if (!/^\d{8}$|^\d{12,14}$/.test(s)) return false;
  const digitos = [...s].map(Number);
  const verificador = digitos.pop()!;
  const soma = digitos.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (soma % 10)) % 10 === verificador;
}
