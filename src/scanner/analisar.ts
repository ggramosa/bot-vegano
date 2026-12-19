import {
  FALSOS_POSITIVOS,
  FIM_INGREDIENTES,
  INGREDIENTES,
  INICIO_INGREDIENTES,
  type Ingrediente,
} from "./ingredientes";
import { buscarMarcas, type Marca } from "./marcas";

// ---------------------------------------------------------------------------
// Normalização
// ---------------------------------------------------------------------------

export interface TextoNormalizado {
  /** Minúsculas, sem acento, só letras, números, espaço e . , ; : ( ) */
  texto: string;
  /** mapa[i] = posição no texto original do caractere i de `texto`. */
  mapa: number[];
}

const PONTUACAO = new Set([".", ",", ";", ":", "(", ")"]);
const HIFENS = new Set(["-", "‐", "‑", "–", "¬"]);

/**
 * Deixa o texto do rótulo comparável com a lista de ingredientes e guarda, para
 * cada caractere, de onde ele veio no original (para marcar o trecho na tela).
 * Palavras quebradas no fim da linha ("gela-\ntina") são emendadas.
 */
export function normalizarComMapa(original: string): TextoNormalizado {
  const saida: string[] = [];
  const mapa: number[] = [];
  const empurrar = (ch: string, i: number) => {
    if (ch === " " && (saida.length === 0 || saida[saida.length - 1] === " ")) return;
    saida.push(ch);
    mapa.push(i);
  };

  for (let i = 0; i < original.length; i++) {
    const c = original[i];
    if (HIFENS.has(c)) {
      // hífen de quebra de linha: pula o hífen e a quebra
      let j = i + 1;
      while (j < original.length && (original[j] === " " || original[j] === "\t" || original[j] === "\r")) j++;
      if (original[j] === "\n" && /[a-zà-ÿ]/i.test(original[i - 1] ?? "")) {
        j++;
        while (j < original.length && (original[j] === " " || original[j] === "\t")) j++;
        i = j - 1;
        continue;
      }
      empurrar(" ", i);
      continue;
    }
    const semAcento = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    for (const ch of semAcento) {
      if (/[a-z0-9]/.test(ch)) empurrar(ch, i);
      else if (PONTUACAO.has(ch)) {
        // "leite ," vira "leite," para a pontuação não separar palavras de um termo
        if (saida[saida.length - 1] === " ") {
          saida.pop();
          mapa.pop();
        }
        empurrar(ch, i);
        empurrar(" ", i);
      } else empurrar(" ", i);
    }
  }
  if (saida[saida.length - 1] === " ") {
    saida.pop();
    mapa.pop();
  }
  return { texto: saida.join(""), mapa };
}

export const normalizar = (s: string) => normalizarComMapa(s).texto;

// ---------------------------------------------------------------------------
// Busca de termos
// ---------------------------------------------------------------------------

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Transforma um termo normalizado em expressão regular.
 * - Palavras separadas por qualquer quantidade de espaço.
 * - Entre sigla e número o espaço é opcional: "ins 120" acha "INS120".
 */
export function termoParaRegex(termo: string): RegExp {
  const pedacos = normalizar(termo).match(/[a-z]+|[0-9]+|\s+/g) ?? [];
  let fonte = "";
  for (let k = 0; k < pedacos.length; k++) {
    const p = pedacos[k];
    if (/\s/.test(p)) {
      const antes = pedacos[k - 1] ?? "";
      const depois = pedacos[k + 1] ?? "";
      const siglaENumero = /^[a-z]{2,}$/.test(antes) && /^[0-9]/.test(depois);
      fonte += siglaENumero ? "\\s*" : "\\s+";
    } else {
      const anterior = pedacos[k - 1] ?? "";
      if (/^[0-9]/.test(p) && /^[a-z]{2,}$/.test(anterior)) fonte += "\\s*";
      fonte += escapar(p);
    }
  }
  return new RegExp(`(?<![a-z0-9])${fonte}(?![a-z0-9])`, "g");
}

interface Termo {
  ingrediente: Ingrediente;
  termo: string;
  regex: RegExp;
}

const TERMOS: Termo[] = INGREDIENTES.flatMap((ingrediente) =>
  ingrediente.termos.map((termo) => ({ ingrediente, termo, regex: termoParaRegex(termo) })),
);

const REGEX_FALSOS = FALSOS_POSITIVOS.map(termoParaRegex);

// ---------------------------------------------------------------------------
// Leitura aproximada (erros comuns de OCR)
// ---------------------------------------------------------------------------

/** Distância de edição limitada a 1, suficiente para um erro de leitura. */
export function distanciaUm(a: string, b: string): boolean {
  if (a === b) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let erros = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++erros > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return erros + (a.length - i) + (b.length - j) === 1;
}

/** Letras que o OCR costuma trocar entre si. */
const CONFUNDIVEIS = ["il1tj|!", "o0ce", "s5", "b8", "g9q", "z2", "nh", "uv"];
const confundiveis = (x: string, y: string) => CONFUNDIVEIS.some((g) => g.includes(x) && g.includes(y));

/** Para palavras curtas (5 letras) só aceita a troca de letras parecidas: "lelte" é leite. */
function trocaParecida(lido: string, termo: string): boolean {
  if (lido.length !== termo.length) return false;
  let trocas = 0;
  for (let k = 0; k < lido.length; k++) {
    if (lido[k] === termo[k]) continue;
    if (!confundiveis(lido[k], termo[k]) || ++trocas > 1) return false;
  }
  return trocas === 1;
}

/** Palavras reais que ficam a uma letra de um termo e não podem virar achado. */
const PALAVRAS_REAIS = new Set([
  "cafeina", "lactase", "cistina", "leitura", "gelatinosa", "geleia", "carnauba", "salmao",
  "pexe", "frangos", "manteigas", "ovos", "seda", "carnes", "banho", "banana", "lecitinas",
  "quitosanas", "lacteas", "lactea", "caseiro", "caseira", "albumin", "queijos", "leites",
  "suina", "suino", "mela", "melao", "gemada", "carina",
]);

const TERMOS_APROXIMAVEIS = TERMOS.filter(
  (t) => !t.termo.includes(" ") && /^[a-z]+$/.test(t.termo) && t.termo.length >= 5,
);

function aproximar(palavra: string): Termo | undefined {
  if (palavra.length < 5 || PALAVRAS_REAIS.has(palavra)) return undefined;
  for (const t of TERMOS_APROXIMAVEIS) {
    if (t.termo.length >= 6 ? distanciaUm(palavra, t.termo) : trocaParecida(palavra, t.termo)) return t;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Contexto: traços, negação, região dos ingredientes
// ---------------------------------------------------------------------------

const TRACOS = /pode(m)? conter|pode ter|tracos? de|contem tracos|mesmo equipamento|mesma (linha|fabrica)|processa(m)? (tambem|produtos)|contaminacao cruzada/;
const NEGACAO_FRASE = /nao contem|nao possui|isento de|livre de|nao tem/;
const NEGACAO_PERTO = /(?:^|\s)(sem|zero|0|livre de|isento de|isenta de)(\s+(adicao de|de|o|a))?\s+$/;

/** Início da frase (depois do último ponto) que contém a posição. */
function inicioDaFrase(texto: string, pos: number, limite: number) {
  const ponto = Math.max(texto.lastIndexOf(".", pos - 1), texto.lastIndexOf(";", pos - 1));
  return Math.max(ponto + 1, limite);
}

export interface Regiao {
  inicio: number;
  fim: number;
}

/** Acha a lista de ingredientes: de "Ingredientes:" até a tabela nutricional ou o modo de uso. */
export function acharRegiao(texto: string): Regiao | null {
  let inicio = -1;
  for (const comDoisPontos of [true, false]) {
    for (const palavra of INICIO_INGREDIENTES) {
      const re = new RegExp(`(?<![a-z])${palavra}${comDoisPontos ? "\\s*:" : "(?![a-z])"}`);
      const m = re.exec(texto);
      if (m && (inicio === -1 || m.index < inicio)) inicio = m.index;
    }
    if (inicio !== -1) break;
  }
  if (inicio === -1) return null;

  let fim = texto.length;
  for (const palavra of FIM_INGREDIENTES) {
    const re = new RegExp(`(?<![a-z])${escapar(palavra)}(?![a-z])`, "g");
    re.lastIndex = inicio + 1;
    const m = re.exec(texto);
    if (m && m.index < fim) fim = m.index;
  }
  return { inicio, fim };
}

/** Frases de alérgicos ("ALÉRGICOS: CONTÉM LEITE") que ficaram fora da lista. */
function frasesDeAlergicos(texto: string, regiao: Regiao): Regiao[] {
  const out: Regiao[] = [];
  const re = /alergicos?\s*:?[^.]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const r = { inicio: m.index, fim: m.index + m[0].length };
    if (r.fim <= regiao.inicio || r.inicio >= regiao.fim) out.push(r);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Análise
// ---------------------------------------------------------------------------

export type Tipo = "contem" | "tracos";

export interface Ocorrencia {
  /** Posições no texto original. */
  inicio: number;
  fim: number;
  /** Como está escrito no rótulo. */
  trecho: string;
  /** true quando a palavra foi reconhecida com um erro de leitura (ex.: "lelte"). */
  aproximado: boolean;
}

export interface Achado {
  ingrediente: Ingrediente;
  tipo: Tipo;
  ocorrencias: Ocorrencia[];
}

export type Veredito = "vegano" | "nao-vegano" | "verificar" | "sem-texto";

export interface Resultado {
  veredito: Veredito;
  /** Ingredientes de origem animal. */
  animais: Achado[];
  /** Podem ser de origem animal. */
  talvez: Achado[];
  /** "Pode conter traços de...": não muda o veredito. */
  tracos: Achado[];
  /** Marcas do catálogo Beleza Vegana Brasileira citadas no rótulo. */
  marcas: Marca[];
  /** Onde está a lista de ingredientes, no texto original. Null se não achou "Ingredientes". */
  regiao: Regiao | null;
}

export function analisar(original: string): Resultado {
  const { texto: completo, mapa } = normalizarComMapa(original);
  const marcas = buscarMarcas(completo);

  const palavras = completo.match(/[a-z]{2,}/g)?.length ?? 0;
  if (palavras < 2) {
    return { veredito: "sem-texto", animais: [], talvez: [], tracos: [], marcas, regiao: null };
  }

  const regiaoNorm = acharRegiao(completo);
  const trechos: Regiao[] = regiaoNorm
    ? [regiaoNorm, ...frasesDeAlergicos(completo, regiaoNorm)]
    : [{ inicio: 0, fim: completo.length }];

  // Apaga (com espaços, para não mexer nas posições) o que só parece animal
  const ocupado = new Uint8Array(completo.length);
  let texto = completo;
  for (const re of REGEX_FALSOS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(completo))) {
      let fim = m.index + m[0].length;
      // "lecitina de soja (INS 322)": o código entre parênteses é do mesmo ingrediente
      const parenteses = /^\s*\([^()]{0,40}\)/.exec(completo.slice(fim));
      if (parenteses) fim += parenteses[0].length;
      texto = texto.slice(0, m.index) + " ".repeat(fim - m.index) + texto.slice(fim);
    }
  }

  const dentro = (pos: number) => trechos.some((r) => pos >= r.inicio && pos < r.fim);
  const grupos = new Map<string, Achado>();

  const registrar = (t: Termo, ini: number, fim: number, aproximado: boolean) => {
    if (!dentro(ini)) return;
    for (let k = ini; k < fim; k++) if (ocupado[k]) return;

    const limite = trechos.find((r) => ini >= r.inicio && ini < r.fim)!.inicio;
    const frase = texto.slice(inicioDaFrase(texto, ini, limite), ini);
    if (NEGACAO_FRASE.test(frase) || NEGACAO_PERTO.test(texto.slice(Math.max(limite, ini - 30), ini))) return;

    for (let k = ini; k < fim; k++) ocupado[k] = 1;
    const tipo: Tipo = TRACOS.test(frase) ? "tracos" : "contem";
    const chave = `${t.ingrediente.id}:${tipo}`;
    const inicioOriginal = mapa[ini];
    const fimOriginal = mapa[fim - 1] + 1;
    const ocorrencia = {
      inicio: inicioOriginal,
      fim: fimOriginal,
      trecho: original.slice(inicioOriginal, fimOriginal),
      aproximado,
    };
    const grupo = grupos.get(chave);
    if (grupo) grupo.ocorrencias.push(ocorrencia);
    else grupos.set(chave, { ingrediente: t.ingrediente, tipo, ocorrencias: [ocorrencia] });
  };

  // Termos mais longos primeiro: "soro de leite" ganha de "leite"
  const encontrados: { t: Termo; ini: number; fim: number }[] = [];
  for (const t of TERMOS) {
    t.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = t.regex.exec(texto))) encontrados.push({ t, ini: m.index, fim: m.index + m[0].length });
  }
  encontrados.sort((a, b) => b.fim - b.ini - (a.fim - a.ini) || a.ini - b.ini);
  for (const e of encontrados) registrar(e.t, e.ini, e.fim, false);

  // Depois, palavras que não bateram com nada mas estão a uma letra de um termo
  const palavra = /[a-z]+/g;
  let m: RegExpExecArray | null;
  while ((m = palavra.exec(texto))) {
    if (ocupado[m.index]) continue;
    const t = aproximar(m[0]);
    if (t) registrar(t, m.index, m.index + m[0].length, true);
  }

  const ordenar = (lista: Achado[]) =>
    lista.sort((a, b) => a.ocorrencias[0].inicio - b.ocorrencias[0].inicio);
  const todos = [...grupos.values()];
  const animais = ordenar(todos.filter((a) => a.tipo === "contem" && a.ingrediente.origem === "animal"));
  const talvez = ordenar(todos.filter((a) => a.tipo === "contem" && a.ingrediente.origem === "talvez"));
  const tracos = ordenar(todos.filter((a) => a.tipo === "tracos"));

  const veredito: Veredito = animais.length ? "nao-vegano" : talvez.length ? "verificar" : "vegano";
  const regiao = regiaoNorm
    ? { inicio: mapa[regiaoNorm.inicio], fim: regiaoNorm.fim >= mapa.length ? original.length : mapa[regiaoNorm.fim] }
    : null;

  return { veredito, animais, talvez, tracos, marcas, regiao };
}
