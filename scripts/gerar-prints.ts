/**
 * Gera os prints do README com as respostas reais do bot.
 *
 * Roda o bot de verdade (mesmo código, mesmo OCR) com a API do Telegram
 * interceptada, guarda o que ele responderia e desenha as conversas numa página
 * parecida com um chat, fotografada pelo Chrome. O Open Food Facts responde com
 * os dados salvos em tests/dados, para o print não mudar quando a base mudar.
 *
 * Uso: npm run prints   (CHROME_PATH aponta para o Chrome, se não estiver no lugar padrão)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Update } from "grammy/types";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { criarBot } from "../src/bot";
import { encerrarOcr, lerRotulo } from "../src/ocr";

const raiz = join(import.meta.dirname, "..");
const dados = (nome: string) => readFileSync(join(raiz, "tests/dados", `${nome}.json`), "utf8");
const fotoExemplo = (nome: string) => readFileSync(join(raiz, "tests/fotos", `${nome}.webp`));

type Bolha = { de: "pessoa" | "bot"; html: string } | { de: "pessoa"; foto: string };

let fotoDaVez = "";
let saida: Bolha[] = [];

const bot = criarBot("0:PRINTS", {
  botInfo: { id: 1, is_bot: true, first_name: "Bot vegano", username: "bot_vegano_bot" } as never,
  lerRotulo,
  baixar: async () => fotoExemplo(fotoDaVez),
  buscador: async (url) =>
    new Response(String(url).includes("search.openfoodfacts") ? dados("busca-oreo") : dados("produto-oreo")),
});
bot.api.config.use(async (_prev, metodo, payload) => {
  const p = payload as { text?: string };
  if (metodo === "sendMessage" && p.text && !p.text.startsWith("📷 Lendo")) saida.push({ de: "bot", html: p.text });
  const resultados: Record<string, unknown> = {
    sendMessage: { message_id: 1, date: 0, chat: { id: 1, type: "private" } },
    getFile: { file_id: "f", file_unique_id: "f", file_path: "foto.jpg" },
  };
  return { ok: true, result: resultados[metodo] ?? true } as never;
});

let id = 0;
const mensagem = (extra: object) =>
  ({ update_id: ++id, message: { message_id: id, date: 0, chat: { id: 1, type: "private" }, from: { id: 1, is_bot: false, first_name: "Ana" }, ...extra } }) as Update;

async function texto(t: string) {
  saida.push({ de: "pessoa", html: t.replace(/&/g, "&amp;").replace(/</g, "&lt;") });
  const comando = t.startsWith("/") ? { entities: [{ type: "bot_command", offset: 0, length: t.split(" ")[0].length }] } : {};
  await bot.handleUpdate(mensagem({ text: t, ...comando }));
}

async function foto(nome: string) {
  fotoDaVez = nome;
  saida.push({ de: "pessoa", foto: `data:image/webp;base64,${fotoExemplo(nome).toString("base64")}` });
  await bot.handleUpdate(mensagem({ photo: [{ file_id: nome, file_unique_id: nome, width: 1000, height: 1300 }] }));
}

async function conversa(passos: () => Promise<void>): Promise<Bolha[]> {
  saida = [];
  await passos();
  return saida;
}

const conversas = {
  foto: await conversa(() => foto("biscoito")),
  nome: await conversa(() => texto("oreo")),
};
await encerrarOcr();

const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px/1.38 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; }
  .tela { background: #dfe8d5; display: flex; flex-direction: column; }
  .topo { background: #2f6b3a; color: #fff; padding: 12px 16px; display: flex; gap: 12px; align-items: center; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; background: #9fd28a; display: grid; place-items: center; font-size: 22px; }
  .topo b { display: block; font-size: 16px; }
  .topo small { opacity: .8; }
  .chat { padding: 14px 12px 20px; display: flex; flex-direction: column; gap: 8px; }
  .bolha { max-width: 86%; padding: 8px 11px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; box-shadow: 0 1px 1px rgba(0,0,0,.12); }
  .bot { background: #fff; align-self: flex-start; border-bottom-left-radius: 4px; }
  .pessoa { background: #d6f5c3; align-self: flex-end; border-bottom-right-radius: 4px; }
  .foto { padding: 4px; }
  .foto img { display: block; width: 240px; border-radius: 10px; }
  a { color: #1f6fb2; text-decoration: none; }
  code { font: 13px ui-monospace, Menlo, monospace; background: #f1f1ee; padding: 0 3px; border-radius: 4px; }
  blockquote { margin: 4px 0 0; padding: 4px 8px; border-left: 3px solid #2f6b3a; background: #f2f6ee; border-radius: 4px; font-size: 14px; }
  blockquote span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
`;

function pagina(bolhas: Bolha[]) {
  const corpo = bolhas
    .map((b) =>
      "foto" in b
        ? `<div class="bolha pessoa foto"><img src="${b.foto}" alt=""></div>`
        : `<div class="bolha ${b.de}">${b.html.replace(/<blockquote expandable>/g, "<blockquote><span>").replace(/<\/blockquote>/g, "</span></blockquote>")}</div>`,
    )
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><style>${CSS}</style>
    <div class="tela"><div class="topo"><div class="avatar">🌱</div><div><b>Bot vegano</b><small>bot</small></div></div>
    <div class="chat">${corpo}</div></div>`;
}

mkdirSync(join(raiz, "docs"), { recursive: true });
const navegador = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" });
for (const [nome, bolhas] of Object.entries(conversas)) {
  const aba = await navegador.newPage({ viewport: { width: 420, height: 800 }, deviceScaleFactor: 1 });
  await aba.setContent(pagina(bolhas));
  const png = await aba.locator(".tela").screenshot();
  await sharp(png).webp({ quality: 75 }).toFile(join(raiz, "docs", `${nome}.webp`));
  await aba.close();
  console.log(`docs/${nome}.webp`);
}
await navegador.close();
