import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { webhookCallback } from "grammy";
import { criarBot } from "./bot";
import { aquecerOcr, encerrarOcr, lerRotulo } from "./ocr";

/**
 * Dois modos:
 * - Com URL pública (WEBHOOK_URL, ou RENDER_EXTERNAL_URL que o Render define
 *   sozinho): sobe um servidor HTTP e o Telegram manda as mensagens para ele.
 *   É o que permite o plano grátis do Render dormir quando ninguém usa.
 * - Sem URL: long polling, para rodar no computador sem expor nada.
 */

const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  console.error("Defina TELEGRAM_TOKEN com o token que o @BotFather deu. Veja o .env.example.");
  process.exit(1);
}

const bot = criarBot(token, { lerRotulo });
const urlPublica = (process.env.WEBHOOK_URL ?? process.env.RENDER_EXTERNAL_URL)?.replace(/\/$/, "");

const comandos = [
  { command: "start", description: "Como usar" },
  { command: "produto", description: "Buscar um produto pelo nome" },
  { command: "ingrediente", description: "De onde vem um ingrediente" },
  { command: "sobre", description: "Como o bot funciona e seus limites" },
];
aquecerOcr();

if (urlPublica) {
  // O Telegram manda este segredo num cabeçalho: só ele consegue chamar o webhook.
  // Sai do token para ser o mesmo a cada vez que o serviço acorda.
  const segredo = process.env.WEBHOOK_SECRET ?? createHash("sha256").update(`webhook:${token}`).digest("hex");
  const caminho = "/telegram";
  const receber = webhookCallback(bot, "http", { secretToken: segredo, timeoutMilliseconds: 55_000 });

  const servidor = createServer((req, res) => {
    if (req.method === "POST" && req.url === caminho) return void receber(req, res);
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end("Bot vegano no ar.\n");
  });
  const porta = Number(process.env.PORT ?? 3000);
  servidor.listen(porta, async () => {
    await bot.init();
    await bot.api.setMyCommands(comandos);
    await bot.api.setWebhook(`${urlPublica}${caminho}`, {
      secret_token: segredo,
      allowed_updates: ["message"],
    });
    console.log(`@${bot.botInfo.username} recebendo mensagens em ${urlPublica}${caminho} (porta ${porta})`);
  });

  const parar = () => servidor.close(() => encerrarOcr().then(() => process.exit(0)));
  process.once("SIGTERM", parar);
  process.once("SIGINT", parar);
} else {
  await bot.api.setMyCommands(comandos);
  await bot.api.deleteWebhook();
  const parar = () => bot.stop().then(encerrarOcr);
  process.once("SIGTERM", parar);
  process.once("SIGINT", parar);
  await bot.start({
    allowed_updates: ["message"],
    onStart: (info) => console.log(`@${info.username} rodando (long polling). Mande uma mensagem para ele no Telegram.`),
  });
}
