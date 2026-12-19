/**
 * De ponta a ponta: lê as fotos de exemplo do scanner-vegano com o OCR do bot
 * (sharp + Tesseract no Node, modelo de português do npm) e confere o
 * veredito. Roda sem internet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { encerrarOcr, lerRotulo, prepararImagem } from "../src/ocr";
import { analisar } from "../src/scanner/analisar";

const foto = (nome: string) => readFileSync(join(__dirname, "fotos", `${nome}.webp`));
const ids = (lista: { ingrediente: { id: string } }[]) => lista.map((a) => a.ingrediente.id);
const ler = async (nome: string) => analisar((await lerRotulo(foto(nome))).texto);

afterAll(() => encerrarOcr());

describe("prepararImagem", () => {
  it("aumenta foto pequena, passa para cinza e estica o contraste", async () => {
    const pequena = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#8a6" } })
      .composite([{ input: Buffer.from('<svg width="200" height="40"><rect width="200" height="40" fill="#553"/></svg>'), top: 100, left: 100 }])
      .jpeg()
      .toBuffer();
    const pronta = await prepararImagem(pequena);
    const { info } = await sharp(pronta).raw().toBuffer({ resolveWithObject: true });
    expect(info.width).toBe(1200);
    expect(info.height).toBe(900);
    const stats = await sharp(pronta).stats();
    expect(stats.isOpaque).toBe(true);
    expect(stats.channels[0].min).toBeLessThan(10);
    expect(stats.channels[0].max).toBeGreaterThan(245);
  });

  it("respeita a rotação que a câmera grava no arquivo", async () => {
    const deitada = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#fff" } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const info = await sharp(await prepararImagem(deitada)).metadata();
    expect([info.width, info.height]).toEqual([1200, 1600]);
  });
});

describe("OCR das fotos de exemplo", { timeout: 120_000 }, () => {
  it("biscoito recheado: acha leite e soro de leite", async () => {
    const r = await ler("biscoito");
    expect(r.veredito).toBe("nao-vegano");
    expect(ids(r.animais)).toEqual(expect.arrayContaining(["leite", "soro-de-leite"]));
    expect(ids(r.talvez)).not.toContain("lecitina");
  });

  it("pão de forma: emulsificantes de origem incerta e traços de leite e ovo", async () => {
    const r = await ler("pao");
    expect(r.veredito).toBe("verificar");
    expect(ids(r.talvez)).toEqual(expect.arrayContaining(["mono-diglicerideos", "acido-estearico"]));
    expect(ids(r.tracos)).toEqual(expect.arrayContaining(["leite", "ovo"]));
  });

  it("batom com cera de carnaúba e corantes minerais: vegano", async () => {
    const r = await ler("batom");
    expect(r.veredito).toBe("vegano");
  });
});
