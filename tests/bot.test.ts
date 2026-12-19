import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Update } from "grammy/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarBot, type Dependencias } from "../src/bot";

/**
 * O bot inteiro, sem internet: as chamadas para a API do Telegram são
 * interceptadas e guardadas, o Open Food Facts responde com dados salvos e o
 * OCR é um falso que devolve um texto pronto.
 */

const dados = (nome: string) => readFileSync(join(__dirname, "dados", `${nome}.json`), "utf8");

interface Chamada {
  metodo: string;
  dados: Record<string, unknown>;
}

const BOT_INFO = {
  id: 1,
  is_bot: true,
  first_name: "Bot vegano",
  username: "bot_vegano_teste_bot",
  can_join_groups: false,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
} as unknown as NonNullable<Dependencias["botInfo"]>;

let chamadas: Chamada[];
let idMensagem: number;

function montar(deps: Partial<Dependencias> = {}) {
  const bot = criarBot("123:TESTE", {
    botInfo: BOT_INFO,
    lerRotulo: async () => ({ texto: "", confianca: 0 }),
    buscador: async () => new Response(dados("busca-vazia")),
    baixar: async () => Buffer.from("foto"),
    ...deps,
  });
  bot.api.config.use(async (_prev, metodo, payload) => {
    chamadas.push({ metodo, dados: payload as Record<string, unknown> });
    const resultados: Record<string, unknown> = {
      sendMessage: { message_id: ++idMensagem, date: 0, chat: { id: 42, type: "private" } },
      getFile: { file_id: "abc", file_unique_id: "u", file_path: "photos/file_1.jpg" },
    };
    return { ok: true, result: resultados[metodo] ?? true } as never;
  });
  return bot;
}

let idUpdate = 0;
const mensagem = (extra: Record<string, unknown>): Update =>
  ({
    update_id: ++idUpdate,
    message: { message_id: idUpdate, date: 0, chat: { id: 42, type: "private", first_name: "Ana" }, from: { id: 42, is_bot: false, first_name: "Ana" }, ...extra },
  }) as Update;

const texto = (t: string): Update =>
  mensagem({
    text: t,
    ...(t.startsWith("/") ? { entities: [{ type: "bot_command", offset: 0, length: t.split(" ")[0].length }] } : {}),
  });

const respostas = () => chamadas.filter((c) => c.metodo === "sendMessage").map((c) => String(c.dados.text));

beforeEach(() => {
  chamadas = [];
  idMensagem = 100;
});

describe("bot", () => {
  it("/start explica o que dá para mandar", async () => {
    await montar().handleUpdate(texto("/start"));
    const [msg] = respostas();
    expect(msg).toContain("foto da lista de ingredientes");
    expect(chamadas[0].dados.parse_mode).toBe("HTML");
  });

  it("lista colada é analisada na hora", async () => {
    await montar().handleUpdate(texto("Ingredientes: farinha, açúcar, gelatina, sal"));
    expect(respostas()[0]).toContain("Não é vegano");
  });

  it("nome de ingrediente é explicado", async () => {
    await montar().handleUpdate(texto("lanolina"));
    expect(respostas()[0]).toContain("Lanolina");
    expect(respostas()[0]).toContain("ovelha");
  });

  it("nome de produto busca no Open Food Facts e analisa a lista", async () => {
    const buscador = vi.fn(async () => new Response(dados("busca-oreo")));
    await montar({ buscador }).handleUpdate(texto("oreo"));
    const [msg] = respostas();
    expect(chamadas[0].metodo).toBe("sendChatAction");
    expect(msg).toContain("Biscoitos Oreo sabor Milkshake de Morango");
    expect(msg).toContain("Não é vegano");
    expect(msg).toContain("Carmim");
    expect(msg).toContain("Open Food Facts");
    expect(msg).toContain("Também achei: Picolé Oreo (<code>7899975802893</code>)");
  });

  it("a mesma busca não vai duas vezes para o Open Food Facts", async () => {
    const buscador = vi.fn(async () => new Response(dados("busca-oreo")));
    const bot = montar({ buscador });
    await bot.handleUpdate(texto("Oreo"));
    await bot.handleUpdate(texto("oreo"));
    expect(buscador).toHaveBeenCalledTimes(1);
    expect(respostas()).toHaveLength(2);
  });

  it("/produto busca mesmo quando o nome é de um ingrediente", async () => {
    const buscador = vi.fn(async () => new Response(dados("busca-oreo")));
    await montar({ buscador }).handleUpdate(texto("/produto leite"));
    expect(buscador).toHaveBeenCalledOnce();
  });

  it("produto sem ingredientes cadastrados pede foto", async () => {
    await montar({ buscador: async () => new Response(dados("busca-sem-ingredientes")) }).handleUpdate(texto("biscoito recheado"));
    expect(respostas()[0]).toContain("ninguém cadastrou a lista de ingredientes");
  });

  it("produto que não existe, mas é de marca do catálogo vegano", async () => {
    await montar().handleUpdate(texto("protetor solar sallve"));
    expect(respostas()[0]).toContain("Sallve");
    expect(respostas()[0]).toContain("100% veganas");
  });

  it("produto que não existe", async () => {
    await montar().handleUpdate(texto("xyzxyz qwerty"));
    expect(respostas()[0]).toContain("Não achei “xyzxyz qwerty”");
  });

  it("Open Food Facts fora do ar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await montar({ buscador: async () => new Response("", { status: 503 }) }).handleUpdate(texto("oreo"));
    expect(respostas()[0]).toContain("não respondeu agora");
  });

  it("código de barras", async () => {
    const buscador = vi.fn(async () => new Response(dados("produto-oreo")));
    await montar({ buscador }).handleUpdate(texto("7622300989439"));
    expect(String(buscador.mock.calls[0])).toContain("/api/v2/product/7622300989439");
    expect(respostas()[0]).toContain("Não é vegano");
  });

  it("foto: avisa que está lendo, baixa a maior versão, apaga o aviso e responde", async () => {
    const lerRotulo = vi.fn(async () => ({ texto: "INGREDIENTES: açúcar, cera de abelha, carmim.", confianca: 88 }));
    const baixar = vi.fn(async () => Buffer.from("jpg"));
    await montar({ lerRotulo, baixar }).handleUpdate(
      mensagem({
        photo: [
          { file_id: "pequena", file_unique_id: "p", width: 90, height: 120 },
          { file_id: "grande", file_unique_id: "g", width: 1280, height: 1706, file_size: 200_000 },
        ],
      }),
    );
    expect(chamadas.map((c) => c.metodo)).toEqual(["sendMessage", "getFile", "deleteMessage", "sendMessage"]);
    expect(chamadas[1].dados.file_id).toBe("grande");
    expect(baixar).toHaveBeenCalledWith("https://api.telegram.org/file/bot123:TESTE/photos/file_1.jpg");
    expect(chamadas[2].dados.message_id).toBe(101);
    const resposta = respostas()[1];
    expect(resposta).toContain("Não é vegano");
    expect(resposta).toContain("Cera de abelha");
    expect(resposta).toContain("<blockquote expandable>INGREDIENTES: açúcar, cera de abelha, carmim.</blockquote>");
  });

  it("foto ilegível pede outra", async () => {
    await montar({ lerRotulo: async () => ({ texto: "|| ~", confianca: 9 }) }).handleUpdate(
      mensagem({ photo: [{ file_id: "f", file_unique_id: "f", width: 800, height: 600 }] }),
    );
    expect(respostas().at(-1)).toContain("Não consegui ler a foto");
  });

  it("erro no OCR não derruba o bot", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await montar({
      lerRotulo: async () => {
        throw new Error("sem memória");
      },
    }).handleUpdate(mensagem({ photo: [{ file_id: "f", file_unique_id: "f", width: 800, height: 600 }] }));
    expect(respostas().at(-1)).toContain("Não consegui ler essa foto");
  });

  it("imagem mandada como arquivo também é lida; PDF não", async () => {
    const lerRotulo = vi.fn(async () => ({ texto: "Ingredientes: água, açúcar.", confianca: 90 }));
    const bot = montar({ lerRotulo });
    await bot.handleUpdate(mensagem({ document: { file_id: "d", file_unique_id: "d", mime_type: "image/png" } }));
    expect(lerRotulo).toHaveBeenCalledOnce();
    await bot.handleUpdate(mensagem({ document: { file_id: "p", file_unique_id: "p", mime_type: "application/pdf" } }));
    expect(respostas().at(-1)).toContain("Só consigo ler imagens");
  });

  it("figurinha ou áudio: explica o que mandar", async () => {
    await montar().handleUpdate(mensagem({ sticker: { file_id: "s", file_unique_id: "s", type: "regular", width: 1, height: 1, is_animated: false, is_video: false } }));
    expect(respostas()[0]).toContain("Mande o nome do produto");
  });
});
