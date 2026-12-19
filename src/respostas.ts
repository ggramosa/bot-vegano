import type { Achado, Resultado } from "./scanner/analisar";
import { normalizar } from "./scanner/analisar";
import { INGREDIENTES, type Ingrediente } from "./scanner/ingredientes";
import type { Marca } from "./scanner/marcas";
import type { Produto } from "./openfoodfacts";

/**
 * Textos que o bot manda, em HTML do Telegram (só <b>, <i>, <a>, <code> e
 * <blockquote>). Tudo que vem de fora (rótulo, nome de produto) passa por
 * `esc()`.
 */

export const SITE_SCANNER = "https://ggramosa.github.io/scanner-vegano/";
/** Abaixo disso, a leitura da foto merece ser conferida. */
export const CONFIANCA_MINIMA = 60;
/** O Telegram recusa mensagens com mais de 4096 caracteres. */
const LIMITE = 4000;

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const VEREDITOS: Record<Resultado["veredito"], string> = {
  "nao-vegano": "❌ <b>Não é vegano</b>",
  verificar: "⚠️ <b>Talvez não seja vegano</b>\nTem ingrediente que pode vir de planta ou de animal, e o rótulo não diz qual. Só a marca sabe.",
  vegano: "✅ <b>Nenhum ingrediente de origem animal</b>",
  "sem-texto": "🤔 <b>Não achei texto para analisar</b>",
};

function cortar(s: string, max: number) {
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

/** ["leite", "ovo", "soja"] vira "leite, ovo e soja". */
const listar = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}` : (itens[0] ?? "");

function linhaDoAchado(a: Achado) {
  const escritos = [...new Set(a.ocorrencias.map((o) => o.trecho.replace(/\s+/g, " ").trim()))];
  const aproximado = a.ocorrencias.every((o) => o.aproximado);
  const comoEsta = escritos.map((t) => `“${esc(t)}”`).join(", ");
  const nota = aproximado ? ` <i>(lido como ${comoEsta}, confira no rótulo)</i>` : ` (${comoEsta})`;
  return `• <b>${esc(a.ingrediente.nome)}</b>${nota}: ${esc(a.ingrediente.explicacao)}`;
}

function blocoMarcas(marcas: Marca[]) {
  if (!marcas.length) return [];
  const links = marcas.map((m) => `<a href="${esc(m.site)}">${esc(m.nome)}</a>`).join(", ");
  return [
    `💚 ${marcas.length > 1 ? "As marcas" : "A marca"} ${links} ${marcas.length > 1 ? "estão" : "está"} no catálogo <a href="https://veganismo-brasileiro.vercel.app">Beleza Vegana Brasileira</a>, que só tem marcas 100% veganas.`,
  ];
}

/** Para um nome que não está no Open Food Facts mas cita uma marca do catálogo. */
export function soMarcas(marcas: Marca[]): string {
  return [...blocoMarcas(marcas), "Mande uma foto da lista de ingredientes para eu conferir o produto."].join("\n\n");
}

export interface Contexto {
  /** Título acima do veredito, como o nome do produto. */
  titulo?: string;
  /** Texto analisado, mostrado recolhido no fim. */
  textoLido?: string;
  /** Confiança do OCR, quando veio de uma foto. */
  confianca?: number;
  /** Linhas extras no fim, como a fonte dos dados. */
  rodape?: string[];
}

/** O resultado da análise do scanner em uma mensagem. */
export function formatarResultado(r: Resultado, ctx: Contexto = {}): string {
  const partes: string[] = [];
  if (ctx.titulo) partes.push(ctx.titulo);
  partes.push(VEREDITOS[r.veredito]);

  if (r.veredito === "sem-texto") {
    partes.push(
      ctx.confianca !== undefined
        ? "Não consegui ler a foto. Tente de novo mais de perto, com boa luz e sem reflexo, mostrando a lista de ingredientes. Ou digite a lista aqui."
        : "Mande a lista de ingredientes, o nome do produto ou uma foto do rótulo.",
    );
  }
  if (r.animais.length) partes.push(`<b>De origem animal</b>\n${r.animais.map(linhaDoAchado).join("\n")}`);
  if (r.talvez.length) partes.push(`<b>Pode ser de origem animal</b>\n${r.talvez.map(linhaDoAchado).join("\n")}`);
  if (r.tracos.length) {
    const nomes = listar(r.tracos.map((a) => esc(a.ingrediente.nome.toLowerCase())));
    partes.push(`<i>Pode conter traços de ${nomes}. Isso é aviso para alérgicos (contaminação na fábrica) e não muda o resultado.</i>`);
  }
  partes.push(...blocoMarcas(r.marcas));

  if (ctx.confianca !== undefined && r.veredito !== "sem-texto" && ctx.confianca < CONFIANCA_MINIMA) {
    partes.push(
      `📷 A foto ficou difícil de ler (confiança de ${ctx.confianca}%). Confira o texto abaixo. Se algo saiu errado, mande outra foto mais de perto ou cole a lista certa aqui.`,
    );
  }
  if (r.veredito === "vegano" && ctx.confianca !== undefined && !r.regiao) {
    partes.push("Não achei a palavra “Ingredientes” na foto. Se a lista não apareceu inteira, mande outra foto.");
  }
  partes.push(...(ctx.rodape ?? []));

  let mensagem = partes.join("\n\n");
  if (ctx.textoLido) {
    const espaco = LIMITE - mensagem.length - 60;
    if (espaco > 200) {
      // Corta antes de escapar e confere depois: "&" vira "&amp;" e ocupa mais espaço
      let bruto = cortar(ctx.textoLido.replace(/\s+/g, " ").trim(), espaco);
      let citado = esc(bruto);
      while (citado.length > espaco) {
        bruto = cortar(bruto, bruto.length - (citado.length - espaco) - 1);
        citado = esc(bruto);
      }
      mensagem += `\n\n<b>Texto analisado</b>\n<blockquote expandable>${citado}</blockquote>`;
    }
  }
  return cortar(mensagem, LIMITE);
}

const linkProduto = (p: Produto) => `<a href="${esc(p.link)}">${esc(p.nome)}</a>`;
const comMarca = (p: Produto) => (p.marcas.length ? `${linkProduto(p)} (${esc(p.marcas.join(", "))})` : linkProduto(p));

/** Título e rodapé de um produto encontrado no Open Food Facts. */
export function contextoDoProduto(p: Produto, outros: Produto[] = []): Contexto {
  const rodape = [
    "<i>Lista de ingredientes do Open Food Facts, preenchida por voluntários. A receita pode ter mudado: na dúvida, mande uma foto do rótulo.</i>",
  ];
  if (outros.length) {
    rodape.push(`Não é esse? Também achei: ${outros.slice(0, 4).map((o) => `${esc(o.nome)} (<code>${esc(o.codigo)}</code>)`).join(", ")}. Mande o código de barras para ver outro.`);
  }
  return { titulo: `🔎 ${comMarca(p)}`, textoLido: p.ingredientes, rodape };
}

export function semIngredientes(p: Produto): string {
  return [
    `🔎 ${comMarca(p)}`,
    "Achei o produto, mas ninguém cadastrou a lista de ingredientes dele no Open Food Facts.",
    "Mande uma foto da lista de ingredientes que eu leio para você.",
  ].join("\n\n");
}

export function nadaEncontrado(busca: string): string {
  return [
    `Não achei “${esc(cortar(busca, 80))}” no Open Food Facts.`,
    "Tente com a marca junto (“biscoito maizena vitarella”), mande o código de barras ou uma foto da lista de ingredientes.",
  ].join("\n\n");
}

export function codigoNaoEncontrado(codigo: string): string {
  return [
    `O código <code>${esc(codigo)}</code> não está no Open Food Facts.`,
    "Mande uma foto da lista de ingredientes que eu leio para você.",
  ].join("\n\n");
}

// ---------------------------------------------------------------------------
// Ingredientes
// ---------------------------------------------------------------------------

const POR_TERMO = new Map<string, Ingrediente>();
for (const ing of INGREDIENTES) {
  for (const t of [ing.id.replace(/-/g, " "), normalizar(ing.nome), ...ing.termos]) {
    if (!POR_TERMO.has(t)) POR_TERMO.set(t, ing);
  }
}

/** O ingrediente que tem exatamente esse nome (sem diferença de acento ou maiúscula). */
export function acharIngrediente(texto: string): Ingrediente | null {
  const t = normalizar(texto).replace(/[.,;:()]/g, "").replace(/\s+/g, " ").trim();
  return POR_TERMO.get(t) ?? null;
}

export function explicarIngrediente(ing: Ingrediente): string {
  const origem = ing.origem === "animal" ? "❌ <b>De origem animal</b>" : "⚠️ <b>Pode ser de origem animal</b>";
  const nomes = ing.termos.slice(0, 12).map(esc).join(", ");
  return [
    `<b>${esc(ing.nome)}</b>`,
    origem,
    esc(ing.explicacao),
    `<i>No rótulo pode aparecer como: ${nomes}${ing.termos.length > 12 ? "…" : ""}</i>`,
  ].join("\n\n");
}

// ---------------------------------------------------------------------------
// Textos fixos
// ---------------------------------------------------------------------------

export const BOAS_VINDAS = [
  "🌱 <b>Oi! Eu digo se um produto é vegano.</b>",
  "Você pode me mandar:",
  [
    "📷 uma <b>foto da lista de ingredientes</b> de um alimento ou cosmético;",
    "🔢 o <b>código de barras</b> (os números embaixo das barras);",
    "🔎 o <b>nome do produto</b>, como “biscoito oreo”;",
    "📝 a <b>lista de ingredientes</b> colada como texto;",
    "❓ o nome de um ingrediente, como “carmim” ou “INS 120”, para saber de onde ele vem.",
  ].join("\n"),
  "Eu marco o que é de origem animal, o que pode ser e o que é só “pode conter traços”.",
  `A análise é a mesma do <a href="${SITE_SCANNER}">Scanner vegano</a>.`,
].join("\n\n");

export const AJUDA = [
  BOAS_VINDAS,
  "<b>Comandos</b>\n/produto nome: busca um produto pelo nome\n/ingrediente nome: explica um ingrediente\n/sobre: como eu funciono e meus limites",
].join("\n\n");

export const SOBRE = [
  "<b>Como eu funciono</b>",
  `Fotos: leio o texto com OCR (Tesseract, em português), acho a lista de ingredientes e procuro ${INGREDIENTES.length} ingredientes de origem animal em ${INGREDIENTES.reduce((n, i) => n + i.termos.length, 0)} nomes, incluindo códigos INS e nomes INCI de cosméticos.`,
  "Nome e código de barras: busco a lista de ingredientes no Open Food Facts, uma base aberta preenchida por voluntários, e analiso do mesmo jeito.",
  "<b>Limites</b>\nSó sei o que está escrito. Não tenho como saber se um vinho foi clarificado com cola de peixe, de onde veio um “aroma natural” ou se a marca testa em animais. A foto é usada só para a leitura e não fica guardada.",
  `Feito por Maria Rita. Código: <a href="https://github.com/ggramosa/bot-vegano">github.com/ggramosa/bot-vegano</a>`,
].join("\n\n");

export const LENDO_FOTO = "📷 Lendo o rótulo, isso leva uns segundos…";
export const ERRO_FOTO = "Não consegui ler essa foto. Tente de novo, ou cole a lista de ingredientes aqui.";
export const ERRO_BUSCA = "O Open Food Facts não respondeu agora. Tente de novo daqui a pouco, ou mande uma foto da lista de ingredientes.";
export const MUITO_CURTO = "Mande o nome do produto, o código de barras, a lista de ingredientes ou uma foto do rótulo.";
export const ARQUIVO_INVALIDO = "Só consigo ler imagens (JPG, PNG ou WebP). Mande a foto do rótulo.";
