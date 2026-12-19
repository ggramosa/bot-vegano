import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";

/**
 * OCR do rótulo no servidor. É o mesmo Tesseract e o mesmo modelo de português
 * do scanner-vegano, só que rodando no Node: o tratamento da imagem que lá é
 * feito num <canvas> aqui é feito pelo sharp.
 */

const require = createRequire(import.meta.url);
const MODELO = join(dirname(require.resolve("@tesseract.js-data/por/package.json")), "4.0.0_best_int");

export interface Leitura {
  texto: string;
  /** Confiança média do Tesseract, de 0 a 100. */
  confianca: number;
}

let worker: Promise<Worker> | null = null;

/** O worker é criado uma vez e reaproveitado: carregar o modelo leva alguns segundos. */
function obterWorker(): Promise<Worker> {
  if (!worker) {
    worker = createWorker("por", OEM.LSTM_ONLY, { langPath: MODELO, cacheMethod: "none" }).then(async (w) => {
      // PSM.AUTO separa colunas e blocos; o rótulo costuma ter vários
      await w.setParameters({ tessedit_pageseg_mode: PSM.AUTO, preserve_interword_spaces: "0", user_defined_dpi: "300" });
      return w;
    });
    worker.catch(() => {
      worker = null;
    });
  }
  return worker;
}

/**
 * Prepara a foto: corrige a rotação da câmera, deixa o lado maior entre 1200 e
 * 2400 px (o Tesseract lê melhor letras com uns 30 px de altura), passa para
 * tons de cinza e estica o contraste entre os percentis 2 e 98, como no site.
 */
export async function prepararImagem(foto: Buffer): Promise<Buffer> {
  const { data: girada, info } = await sharp(foto).rotate().toBuffer({ resolveWithObject: true });
  const maior = Math.max(info.width, info.height);
  const escala = maior > 2400 ? 2400 / maior : maior < 1200 ? 1200 / maior : 1;
  return sharp(girada)
    .resize({ width: Math.round(info.width * escala), kernel: "lanczos3" })
    .grayscale()
    .normalise({ lower: 2, upper: 98 })
    .png()
    .toBuffer();
}

export async function lerRotulo(foto: Buffer): Promise<Leitura> {
  const [imagem, w] = await Promise.all([prepararImagem(foto), obterWorker()]);
  const { data } = await w.recognize(imagem);
  return { texto: data.text.trim(), confianca: Math.round(data.confidence) };
}

/** Carrega o modelo antes da primeira foto, para a primeira resposta não demorar tanto. */
export function aquecerOcr(): void {
  obterWorker().catch((erro) => console.error("Não deu para carregar o OCR:", erro));
}

export async function encerrarOcr(): Promise<void> {
  if (worker) await (await worker).terminate();
  worker = null;
}
