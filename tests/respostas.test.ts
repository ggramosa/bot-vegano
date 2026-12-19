import { describe, expect, it } from "vitest";
import { entender } from "../src/mensagens";
import * as R from "../src/respostas";
import { analisar } from "../src/scanner/analisar";

describe("entender", () => {
  it("código de barras", () => {
    expect(entender(" 7622300989439 ")).toEqual({ tipo: "codigo", codigo: "7622300989439" });
  });

  it("lista de ingredientes colada", () => {
    expect(entender("Ingredientes: farinha, açúcar").tipo).toBe("lista");
    expect(entender("farinha de trigo, açúcar, gordura vegetal, sal").tipo).toBe("lista");
  });

  it("nome de ingrediente, sem diferença de acento ou maiúscula", () => {
    const p = entender("Carmim");
    expect(p.tipo === "ingrediente" && p.ingrediente.id).toBe("carmim");
    const ins = entender("INS 120");
    expect(ins.tipo === "ingrediente" && ins.ingrediente.id).toBe("carmim");
    const caseina = entender("caseína");
    expect(caseina.tipo === "ingrediente" && caseina.ingrediente.id).toBe("caseina");
  });

  it("o resto é nome de produto", () => {
    expect(entender("biscoito oreo")).toEqual({ tipo: "produto", nome: "biscoito oreo" });
    expect(entender("Nescau 2.0")).toEqual({ tipo: "produto", nome: "Nescau 2.0" });
  });

  it("texto curto demais", () => {
    expect(entender("oi").tipo).toBe("curto");
    expect(entender("👍").tipo).toBe("curto");
  });
});

describe("formatarResultado", () => {
  it("não vegano: lista o ingrediente, como está escrito e de onde vem", () => {
    const msg = R.formatarResultado(analisar("Ingredientes: açúcar, gelatina, corante carmim."));
    expect(msg).toContain("❌ <b>Não é vegano</b>");
    expect(msg).toContain("<b>De origem animal</b>");
    expect(msg).toMatch(/• <b>Gelatina<\/b> \(“gelatina”\): /);
    expect(msg).toContain("“corante carmim”");
    expect(msg).toContain("cochonilha");
  });

  it("talvez: explica que só a marca sabe", () => {
    const msg = R.formatarResultado(analisar("Ingredientes: farinha, glicerina, sal."));
    expect(msg).toContain("⚠️ <b>Talvez não seja vegano</b>");
    expect(msg).toContain("<b>Pode ser de origem animal</b>");
  });

  it("vegano com traços: o aviso não muda o resultado", () => {
    const msg = R.formatarResultado(analisar("Ingredientes: farinha, açúcar. Pode conter leite e ovo."));
    expect(msg).toContain("✅");
    expect(msg).toContain("Pode conter traços de leite e ovo.");
  });

  it("palavra lida com erro de OCR leva aviso para conferir", () => {
    const msg = R.formatarResultado(analisar("Ingredientes: farinha, lelte em pó."));
    expect(msg).toContain("lido como “lelte”, confira no rótulo");
  });

  it("marca do catálogo vira link", () => {
    const msg = R.formatarResultado(analisar("Sallve hidratante. Ingredientes: aqua, glycerin."));
    expect(msg).toMatch(/💚 A marca <a href="https:\/\/[^"]+">Sallve<\/a> está no catálogo/);
  });

  it("foto com pouca confiança pede para conferir e mostra o texto lido", () => {
    const texto = "Ingredientes: farinha, açúcar, sal.";
    const msg = R.formatarResultado(analisar(texto), { textoLido: texto, confianca: 41 });
    expect(msg).toContain("confiança de 41%");
    expect(msg).toContain(`<blockquote expandable>${texto}</blockquote>`);
  });

  it("foto sem texto pede outra foto", () => {
    const msg = R.formatarResultado(analisar("~~"), { textoLido: "~~", confianca: 12 });
    expect(msg).toContain("Não consegui ler a foto");
    expect(msg).not.toContain("confiança de 12%");
  });

  it("escapa HTML do rótulo e respeita o limite do Telegram", () => {
    const enorme = `Ingredientes: <b>gelatina</b> & ${"farinha, ".repeat(800)}`;
    const msg = R.formatarResultado(analisar(enorme), { textoLido: enorme });
    expect(msg).toContain("&lt;b&gt;gelatina&lt;/b&gt; &amp;");
    expect(msg.length).toBeLessThanOrEqual(4000);
    // a citação cortada não pode ficar sem fechar
    expect(msg.endsWith("</blockquote>")).toBe(true);
  });
});

describe("ingredientes", () => {
  it("explica um ingrediente com os outros nomes dele", () => {
    const msg = R.explicarIngrediente(R.acharIngrediente("cera de abelha")!);
    expect(msg).toContain("❌ <b>De origem animal</b>");
    expect(msg).toContain("cera alba");
  });

  it("não acha o que não está na lista", () => {
    expect(R.acharIngrediente("farinha de trigo")).toBeNull();
  });
});
