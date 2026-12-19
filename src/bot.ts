import { Bot, type Context, type BotConfig } from "grammy";
import { entender } from "./mensagens";
import type { Leitura } from "./ocr";
import {
  buscarPorCodigo,
  buscarPorNome,
  type Busca,
  type Buscador,
  type Produto,
} from "./openfoodfacts";
import * as R from "./respostas";
import { analisar, normalizar } from "./scanner/analisar";
import { buscarMarcas } from "./scanner/marcas";

export interface Dependencias {
  /** OCR da foto. Nos testes, um falso que devolve um texto pronto. */
  lerRotulo: (foto: Buffer) => Promise<Leitura>;
  /** fetch usado para o Open Food Facts. */
  buscador?: Buscador;
  /** Baixa um arquivo do Telegram. Por padrão, pela URL de arquivos da API. */
  baixar?: (url: string) => Promise<Buffer>;
  /** Dados do bot, para não chamar getMe ao iniciar (usado nos testes). */
  botInfo?: BotConfig<Context>["botInfo"];
  client?: BotConfig<Context>["client"];
}

/** Fotos maiores que isso nem são baixadas: um rótulo não precisa de mais. */
const TAMANHO_MAXIMO = 10 * 1024 * 1024;
const UMA_HORA = 60 * 60 * 1000;

/** Guarda as respostas do Open Food Facts por uma hora: a base limita 10 buscas por minuto. */
class Cache<T> {
  private itens = new Map<string, { valor: T; ate: number }>();
  constructor(private validade = UMA_HORA, private maximo = 500) {}
  async obter(chave: string, criar: () => Promise<T>): Promise<T> {
    const item = this.itens.get(chave);
    if (item && item.ate > Date.now()) return item.valor;
    const valor = await criar();
    if (this.itens.size >= this.maximo) this.itens.delete(this.itens.keys().next().value!);
    this.itens.set(chave, { valor, ate: Date.now() + this.validade });
    return valor;
  }
}

const baixarPadrao = async (url: string) => {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!resposta.ok) throw new Error(`Telegram respondeu ${resposta.status} ao baixar a foto`);
  return Buffer.from(await resposta.arrayBuffer());
};

const OPCOES = { parse_mode: "HTML", link_preview_options: { is_disabled: true } } as const;

export function criarBot(token: string, deps: Dependencias): Bot {
  const bot = new Bot(token, { botInfo: deps.botInfo, client: deps.client });
  const buscador = deps.buscador ?? fetch;
  const baixar = deps.baixar ?? baixarPadrao;
  const buscas = new Cache<Busca>();
  const codigos = new Cache<Produto | null>();

  const responder = (ctx: Context, texto: string) => ctx.reply(texto, OPCOES);

  /** Analisa a lista de um produto do Open Food Facts e junta as marcas do catálogo citadas no nome. */
  async function responderProduto(ctx: Context, produto: Produto, outros: Produto[] = []) {
    if (!produto.ingredientes) return responder(ctx, R.semIngredientes(produto));
    const resultado = analisar(produto.ingredientes);
    const marcas = buscarMarcas(normalizar(`${produto.nome} ${produto.marcas.join(" ")}`));
    for (const m of marcas) if (!resultado.marcas.includes(m)) resultado.marcas.push(m);
    return responder(ctx, R.formatarResultado(resultado, R.contextoDoProduto(produto, outros)));
  }

  async function porNome(ctx: Context, nome: string) {
    await ctx.replyWithChatAction("typing");
    let busca: Busca;
    try {
      busca = await buscas.obter(normalizar(nome), () => buscarPorNome(nome, buscador));
    } catch (erro) {
      console.error(erro);
      return responder(ctx, R.ERRO_BUSCA);
    }
    const [primeiro, ...outros] = busca.produtos;
    if (primeiro) return responderProduto(ctx, primeiro, outros);

    // Fora do Open Food Facts, mas talvez seja uma marca do catálogo de cosméticos veganos
    const marcas = buscarMarcas(normalizar(nome));
    if (marcas.length) return responder(ctx, R.soMarcas(marcas));
    return responder(ctx, R.nadaEncontrado(nome));
  }

  async function porCodigo(ctx: Context, codigo: string) {
    await ctx.replyWithChatAction("typing");
    let produto: Produto | null;
    try {
      produto = await codigos.obter(codigo, () => buscarPorCodigo(codigo, buscador));
    } catch (erro) {
      console.error(erro);
      return responder(ctx, R.ERRO_BUSCA);
    }
    if (!produto) return responder(ctx, R.codigoNaoEncontrado(codigo));
    return responderProduto(ctx, produto);
  }

  async function porFoto(ctx: Context, fileId: string, tamanho?: number) {
    if (tamanho && tamanho > TAMANHO_MAXIMO) return responder(ctx, R.ERRO_FOTO);
    const aviso = await ctx.reply(R.LENDO_FOTO);
    let leitura: Leitura;
    try {
      const arquivo = await ctx.api.getFile(fileId);
      if (!arquivo.file_path) throw new Error("Telegram não devolveu o caminho do arquivo");
      const foto = await baixar(`https://api.telegram.org/file/bot${token}/${arquivo.file_path}`);
      leitura = await deps.lerRotulo(foto);
    } catch (erro) {
      console.error(erro);
      await ctx.api.deleteMessage(aviso.chat.id, aviso.message_id).catch(() => {});
      return responder(ctx, R.ERRO_FOTO);
    }
    await ctx.api.deleteMessage(aviso.chat.id, aviso.message_id).catch(() => {});
    const resultado = analisar(leitura.texto);
    return responder(
      ctx,
      R.formatarResultado(resultado, { textoLido: leitura.texto, confianca: leitura.confianca }),
    );
  }

  bot.command("start", (ctx) => responder(ctx, R.BOAS_VINDAS));
  bot.command(["ajuda", "help"], (ctx) => responder(ctx, R.AJUDA));
  bot.command("sobre", (ctx) => responder(ctx, R.SOBRE));

  bot.command("produto", (ctx) => {
    const nome = ctx.match.trim();
    return nome.length >= 2 ? porNome(ctx, nome) : responder(ctx, "Escreva o nome depois do comando, assim: /produto biscoito oreo");
  });

  bot.command("ingrediente", (ctx) => {
    const ing = R.acharIngrediente(ctx.match);
    if (ing) return responder(ctx, R.explicarIngrediente(ing));
    if (!ctx.match.trim()) return responder(ctx, "Escreva o nome depois do comando, assim: /ingrediente carmim");
    return responder(
      ctx,
      `Não conheço “${R.esc(ctx.match.trim())}” como ingrediente de origem animal. Pela minha lista, ele não vem de animal, mas posso não ter tudo.`,
    );
  });

  bot.on("message:photo", (ctx) => {
    const maior = ctx.message.photo.at(-1)!;
    return porFoto(ctx, maior.file_id, maior.file_size);
  });

  bot.on("message:document", (ctx) => {
    const doc = ctx.message.document;
    if (!doc.mime_type?.startsWith("image/")) return responder(ctx, R.ARQUIVO_INVALIDO);
    return porFoto(ctx, doc.file_id, doc.file_size);
  });

  bot.on("message:text", (ctx) => {
    if (ctx.message.text.startsWith("/")) return responder(ctx, R.AJUDA);
    const pedido = entender(ctx.message.text);
    switch (pedido.tipo) {
      case "codigo":
        return porCodigo(ctx, pedido.codigo);
      case "lista":
        return responder(ctx, R.formatarResultado(analisar(pedido.texto)));
      case "ingrediente":
        return responder(ctx, R.explicarIngrediente(pedido.ingrediente));
      case "produto":
        return porNome(ctx, pedido.nome);
      case "curto":
        return responder(ctx, R.MUITO_CURTO);
    }
  });

  bot.on("message", (ctx) => responder(ctx, R.MUITO_CURTO));

  bot.catch((erro) => console.error("Erro ao responder:", erro.error));
  return bot;
}
