<h1 align="center">Bot vegano</h1>

<p align="center">
  Um bot do Telegram que diz se um produto é vegano. Mande a foto do rótulo, o código de barras ou o nome do produto.
</p>

<p align="center">
  Ainda não publicado no Telegram. <a href="#rodar-no-computador"><strong>Veja como rodar no seu computador</strong></a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-5fa04e?style=for-the-badge&logo=nodedotjs&logoColor=white">
  <img alt="grammY" src="https://img.shields.io/badge/grammY-Telegram-26a5e4?style=for-the-badge&logo=telegram&logoColor=white">
  <img alt="Tesseract.js" src="https://img.shields.io/badge/Tesseract.js-OCR-444444?style=for-the-badge">
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-6e9f18?style=for-the-badge&logo=vitest&logoColor=white">
</p>

<p align="center">
  <img src="docs/foto.webp" alt="Foto do rótulo de um biscoito recheado e a resposta do bot: não é vegano, tem leite e soro de leite" width="300">
  <img src="docs/nome.webp" alt="Busca por oreo: o bot acha o produto no Open Food Facts e marca leite e carmim" width="300">
</p>

---

## Sobre o projeto

O [Scanner vegano](https://ggramosa.github.io/scanner-vegano/) lê a foto do rótulo no navegador. Funciona bem, mas no mercado, com o produto na mão, abrir um site é um passo a mais. O Telegram já está aberto.

Este bot usa a mesma análise de ingredientes do scanner e acrescenta duas coisas que o site não faz: buscar o produto pelo nome e pelo código de barras no [Open Food Facts](https://br.openfoodfacts.org), uma base aberta de rótulos preenchida por voluntários.

É o quinto projeto da série. Os outros são o [Beleza Vegana Brasileira](https://veganismo-brasileiro.vercel.app), o [Guia Vegano de Cuiabá](https://mapa-vegano-cuiaba.vercel.app), um painel de preços da cesta vegana e o [Scanner vegano](https://github.com/ggramosa/scanner-vegano).

## O que dá para mandar

| Mensagem | O que o bot faz |
| --- | --- |
| 📷 Foto da lista de ingredientes | Lê o texto com OCR e analisa. Também aceita a imagem mandada como arquivo. |
| 🔢 Código de barras (`7622300989439`) | Busca o produto no Open Food Facts e analisa a lista de ingredientes cadastrada. |
| 🔎 Nome do produto (`biscoito oreo`) | Busca no Open Food Facts, só entre produtos vendidos no Brasil, e lista outros parecidos. |
| 📝 Lista de ingredientes colada | Analisa direto. |
| ❓ Nome de um ingrediente (`carmim`, `INS 120`, `lanolina`) | Explica de onde ele vem e com que outros nomes aparece. |

Comandos: `/start`, `/produto nome`, `/ingrediente nome`, `/sobre`.

A resposta tem três níveis, como no scanner: **não é vegano**, **talvez não seja** (glicerina, mono e diglicerídeos, aroma natural: o rótulo não diz se vêm de planta ou de animal) e **nenhum ingrediente de origem animal**. "Pode conter traços de leite" aparece como aviso e não muda o resultado. Se o rótulo cita uma marca do catálogo Beleza Vegana Brasileira, o bot avisa e põe o link.

> Os prints são gerados por `npm run prints`: o bot roda de verdade, com o mesmo código e o mesmo OCR, e as respostas são desenhadas numa página de chat. O Open Food Facts responde com dados salvos em `tests/dados`, para o print não mudar quando a base mudar.

## Por que Telegram e não WhatsApp

O WhatsApp só deixa bots usarem a API oficial (WhatsApp Cloud API), que pede conta de empresa na Meta, um número de telefone só para o bot e, desde outubro de 2026, um cartão cadastrado para passar de 1.000 respostas por mês. No Telegram, o bot é criado em um minuto pelo [@BotFather](https://t.me/BotFather), não tem custo e recebe fotos sem limite.

Toda a parte de análise fica fora do código do Telegram (`src/respostas.ts`, `src/ocr.ts`, `src/openfoodfacts.ts`), então dá para ligar no WhatsApp depois trocando só o `src/bot.ts`.

## Como funciona

```
mensagem ──► entender()            código de barras? lista? ingrediente? nome de produto?
   foto ──► prepararImagem()       sharp: corrige a rotação, ajusta o tamanho, tons de cinza e contraste
        ──► Tesseract.js           OCR em português, no servidor
   nome ──► Open Food Facts        Search-a-licious (por nome) ou API v2 (por código), com cache de 1 hora
        ──► analisar()             a mesma função do scanner-vegano
        ──► formatarResultado()    mensagem em HTML do Telegram, com o texto lido recolhido no fim
```

| Arquivo | O que faz |
| --- | --- |
| `src/bot.ts` | As rotas do bot, com [grammY](https://grammy.dev). Recebe as dependências (OCR, fetch) de fora, para os testes trocarem por falsos. |
| `src/mensagens.ts` | Decide o que a pessoa mandou. |
| `src/respostas.ts` | Todos os textos do bot. |
| `src/ocr.ts` | Tratamento da imagem com sharp e OCR com Tesseract.js. |
| `src/openfoodfacts.ts` | Busca por nome e por código de barras, e confere o dígito verificador do código. |
| `src/scanner/` | Cópia da análise do [scanner-vegano](https://github.com/ggramosa/scanner-vegano): lista de ingredientes, falsos positivos e marcas. `npm run scanner` atualiza. |
| `src/index.ts` | Sobe o bot: webhook quando tem URL pública, long polling no computador. |

Algumas decisões:

- **A análise é copiada, não reescrita.** O bot e o site respondem igual para o mesmo rótulo. `npm run scanner` baixa a versão mais nova dos arquivos, e os 30 testes do scanner vêm junto (`tests/scanner.test.ts`) para pegar qualquer diferença.
- **OCR no servidor, com o mesmo modelo.** No site o OCR roda no navegador; aqui roda no Node, com o mesmo Tesseract e o mesmo modelo de português, instalado pelo npm (sem baixar nada na hora). O tratamento que o site faz num `<canvas>` aqui é feito pelo sharp. Cada foto leva cerca de 1 segundo num computador comum e usa uns 260 MB de memória. A foto não é salva.
- **O Open Food Facts é ajuda, não verdade.** A lista vem de voluntários e às vezes é uma foto mal lida ("LECTINA" no lugar de "lecitina"). Por isso a resposta diz de onde veio a lista, mostra o texto analisado e sugere mandar uma foto quando houver dúvida. Produtos com lista cadastrada aparecem primeiro.
- **Respeito aos limites da base.** O Open Food Facts aceita 10 buscas por minuto por IP. O bot guarda cada busca por uma hora e se identifica no `User-Agent`, como a base pede.
- **Webhook com segredo.** No Render, o Telegram manda as mensagens para `/telegram` com um cabeçalho secreto (derivado do token). Chamadas sem ele são recusadas.

## Testes

```bash
npm test
```

São 74 testes, em cinco arquivos:

- `tests/bot.test.ts`: o bot inteiro, sem internet. As chamadas para a API do Telegram são interceptadas e o Open Food Facts responde com respostas reais salvas em `tests/dados`. Confere cada tipo de mensagem, a foto (baixa a maior versão, apaga o "lendo…", responde), o cache, o erro do OCR e a base fora do ar.
- `tests/respostas.test.ts`: como cada pergunta é entendida e como cada resultado vira mensagem, incluindo HTML escapado e o limite de 4.096 caracteres do Telegram.
- `tests/openfoodfacts.test.ts`: a montagem da busca, a leitura das respostas e o dígito verificador do código de barras.
- `tests/ocr.test.ts`: de ponta a ponta. Lê as três fotos de exemplo do scanner com o OCR do bot e confere o veredito de cada uma.
- `tests/scanner.test.ts`: os testes da análise, os mesmos do scanner-vegano.

O GitHub Actions roda a checagem de tipos e os testes a cada push.

## Rodar no computador

Precisa do Node 22 ou mais novo e de um bot criado no [@BotFather](https://t.me/BotFather) (mande `/newbot` e guarde o token).

```bash
npm install
cp .env.example .env      # e cole o token em TELEGRAM_TOKEN
node --env-file=.env --import tsx src/index.ts
```

Sem `WEBHOOK_URL`, o bot usa long polling: não precisa de servidor nem de URL pública, é só mandar mensagem para ele no Telegram.

```bash
npm test
npm run typecheck
npm run prints     # refaz os prints do README (precisa do Chrome)
npm run scanner    # atualiza a análise a partir do scanner-vegano
```

## Publicar no Render (grátis)

1. Em [render.com](https://render.com), **New > Blueprint** e escolha este repositório. O `render.yaml` já tem tudo.
2. Cole o token do BotFather em `TELEGRAM_TOKEN`.
3. Quando o deploy terminar, o bot registra o webhook sozinho, usando a URL que o Render dá.

O plano grátis dorme depois de 15 minutos sem mensagens. A primeira mensagem depois disso acorda o serviço e leva perto de um minuto para ser respondida; as seguintes são na hora.

## Limitações

- O bot só sabe o que está escrito. Não tem como saber se um vinho foi clarificado com cola de peixe, de onde veio um "aroma natural" ou se a marca testa em animais.
- A busca por nome e por código só cobre alimentos que alguém cadastrou no Open Food Facts. Cosméticos quase nunca estão lá: para eles, mande a foto.
- Foto tremida, reflexo de embalagem plástica e rótulo curvo atrapalham a leitura. Quando o OCR tem pouca confiança, a resposta pede para conferir o texto.
- No plano grátis do Render, a primeira resposta depois de um tempo parado demora.

## Autora

Feito por **Maria Rita**, estudante de Engenharia de Software no UniCEUB, em Brasília.
