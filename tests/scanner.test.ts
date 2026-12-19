import { describe, expect, it } from "vitest";
import { acharRegiao, analisar, distanciaUm, normalizar, termoParaRegex } from "../src/scanner/analisar";
import { INGREDIENTES } from "../src/scanner/ingredientes";

const ids = (lista: { ingrediente: { id: string } }[]) => lista.map((a) => a.ingrediente.id);

describe("normalizar", () => {
  it("tira acento, põe em minúsculas e junta espaços", () => {
    expect(normalizar("  AÇÚCAR,   Caseína\n\tGEMA ")).toBe("acucar, caseina gema");
  });

  it("emenda palavra quebrada com hífen no fim da linha", () => {
    expect(normalizar("gela-\ntina")).toBe("gelatina");
    expect(normalizar("gela- \n  tina")).toBe("gelatina");
  });

  it("hífen no meio da linha vira espaço", () => {
    expect(normalizar("goma-laca e L-cisteína")).toBe("goma laca e l cisteina");
  });
});

describe("termoParaRegex", () => {
  it("aceita código com ou sem espaço", () => {
    const re = termoParaRegex("ins 120");
    expect("corante ins120".match(re)).toBeTruthy();
    expect("corante ins 120".match(re)).toBeTruthy();
  });

  it("não acha o termo dentro de outra palavra", () => {
    expect("melado de cana".match(termoParaRegex("mel"))).toBeNull();
    expect("caramelo".match(termoParaRegex("mel"))).toBeNull();
    expect("ovo novo".match(termoParaRegex("ovo"))?.length).toBe(1);
  });
});

describe("distanciaUm", () => {
  it("aceita uma troca, inclusão ou remoção", () => {
    expect(distanciaUm("gelatlna", "gelatina")).toBe(true);
    expect(distanciaUm("gelatna", "gelatina")).toBe(true);
    expect(distanciaUm("gelatinaa", "gelatina")).toBe(true);
  });
  it("recusa palavras iguais ou com dois erros", () => {
    expect(distanciaUm("gelatina", "gelatina")).toBe(false);
    expect(distanciaUm("gelxtlna", "gelatina")).toBe(false);
  });
});

describe("acharRegiao", () => {
  it("vai de Ingredientes até a informação nutricional", () => {
    const t = normalizar("Biscoito. Ingredientes: farinha, leite. Informação nutricional: lactose 0 g");
    const r = acharRegiao(t)!;
    expect(t.slice(r.inicio, r.fim)).toBe("ingredientes: farinha, leite. ");
  });
  it("prefere 'Ingredientes:' com dois-pontos a uma menção solta", () => {
    const t = normalizar("Feito com ingredientes naturais. Ingredientes: arroz");
    expect(t.slice(acharRegiao(t)!.inicio)).toBe("ingredientes: arroz");
  });
});

describe("analisar", () => {
  it("rótulo vegano", () => {
    const r = analisar("Ingredientes: arroz, feijão, cebola, alho, sal e óleo de soja.");
    expect(r.veredito).toBe("vegano");
    expect(r.animais).toEqual([]);
  });

  it("acha leite e derivados e agrupa as ocorrências", () => {
    const r = analisar(
      "Ingredientes: açúcar, leite em pó integral, soro de leite, cacau. Alérgicos: contém leite e derivados.",
    );
    expect(r.veredito).toBe("nao-vegano");
    expect(ids(r.animais)).toEqual(["leite", "soro-de-leite"]);
    expect(r.animais[0].ocorrencias.map((o) => o.trecho)).toEqual(["leite em pó integral", "leite e derivados"]);
  });

  it("guarda a posição exata no texto original, com acento e maiúsculas", () => {
    const texto = "INGREDIENTES: Açúcar, CASEÍNA.";
    const [achado] = analisar(texto).animais;
    const { inicio, fim } = achado.ocorrencias[0];
    expect(texto.slice(inicio, fim)).toBe("CASEÍNA");
  });

  it("não confunde ingredientes vegetais com nomes parecidos", () => {
    const r = analisar(
      "Ingredientes: leite de coco, manteiga de cacau, manteiga de karité, mel de cana, " +
        "lecitina de soja (INS 322), cera de carnaúba, glicerina vegetal (INS 422), queijo vegetal.",
    );
    expect(r.veredito).toBe("vegano");
    expect([...r.animais, ...r.talvez]).toEqual([]);
  });

  it("separa 'pode conter traços' do que o produto contém", () => {
    const r = analisar("Ingredientes: farinha de trigo, água, sal. Pode conter leite e ovo.");
    expect(r.veredito).toBe("vegano");
    expect(ids(r.tracos)).toEqual(["leite", "ovo"]);
  });

  it("ignora negações: 'não contém', 'sem', 'zero'", () => {
    const r = analisar("Ingredientes: aveia, açúcar, sal. Não contém leite nem ovos. Sem lactose. Zero gelatina.");
    expect(r.veredito).toBe("vegano");
  });

  it("'sem' só vale para o ingrediente logo depois", () => {
    const r = analisar("Ingredientes: farinha sem fermento, ovos, sal.");
    expect(ids(r.animais)).toEqual(["ovo"]);
  });

  it("ingredientes que podem ser animais pedem verificação", () => {
    const r = analisar("Ingredientes: farinha, açúcar, mono e diglicerídeos de ácidos graxos (INS 471), aroma natural.");
    expect(r.veredito).toBe("verificar");
    expect(ids(r.talvez)).toEqual(["mono-diglicerideos", "aroma-natural"]);
  });

  it("um ingrediente animal vence os incertos", () => {
    const r = analisar("Ingredientes: açúcar, glicerina, gelatina, aroma natural.");
    expect(r.veredito).toBe("nao-vegano");
    expect(ids(r.animais)).toEqual(["gelatina"]);
    expect(ids(r.talvez)).toEqual(["glicerina", "aroma-natural"]);
  });

  it("reconhece códigos INS e CI e nomes INCI de cosméticos", () => {
    const r = analisar(
      "Composição: Aqua, Cera Alba, Lanolin, Carmine (CI 75470), Hydrolyzed Keratin, Shellac, INS 120.",
    );
    expect(ids(r.animais)).toEqual(["cera-de-abelha", "lanolina", "carmim", "queratina", "goma-laca"]);
    expect(r.animais.find((a) => a.ingrediente.id === "carmim")!.ocorrencias).toHaveLength(3);
  });

  it("termo mais longo ganha: 'soro de leite' não vira também 'leite'", () => {
    const r = analisar("Ingredientes: soro de leite.");
    expect(ids(r.animais)).toEqual(["soro-de-leite"]);
  });

  it("tolera erro de leitura do OCR e marca a ocorrência como aproximada", () => {
    const r = analisar("Ingredientes: açúcar, gelatlna, lelte em pó.");
    expect(ids(r.animais)).toEqual(["gelatina", "leite"]);
    expect(r.animais.every((a) => a.ocorrencias[0].aproximado)).toBe(true);
  });

  it("não aproxima palavras reais parecidas (cafeína não é caseína, lactase não é lactose)", () => {
    const r = analisar("Ingredientes: água, cafeína, enzima lactase, guaraná.");
    expect(r.veredito).toBe("vegano");
  });

  it("só olha a lista de ingredientes: a tabela nutricional fica de fora", () => {
    const r = analisar("Ingredientes: arroz, sal. INFORMAÇÃO NUTRICIONAL Lactose 0 g. Colesterol 0 mg.");
    expect(r.veredito).toBe("vegano");
  });

  it("sem a palavra 'Ingredientes', analisa o texto inteiro", () => {
    const r = analisar("farinha de trigo, ovos, açúcar");
    expect(r.regiao).toBeNull();
    expect(ids(r.animais)).toEqual(["ovo"]);
  });

  it("frase de alérgicos fora da lista também conta", () => {
    const r = analisar("Ingredientes: farinha, açúcar. Modo de preparo: asse. ALÉRGICOS: CONTÉM OVO.");
    expect(ids(r.animais)).toEqual(["ovo"]);
  });

  it("texto vazio ou ilegível", () => {
    expect(analisar("").veredito).toBe("sem-texto");
    expect(analisar("~~ ;; 3 ..").veredito).toBe("sem-texto");
  });

  it("encontra marcas do catálogo Beleza Vegana Brasileira", () => {
    const r = analisar("VIZZELA Cosméticos. Composição: Aqua, Glycerin.");
    expect(r.marcas.map((m) => m.nome)).toEqual(["Vizzela"]);
  });
});

describe("lista de ingredientes", () => {
  it("ids únicos e todo ingrediente tem termos e explicação", () => {
    const vistos = new Set<string>();
    for (const i of INGREDIENTES) {
      expect(vistos.has(i.id), i.id).toBe(false);
      vistos.add(i.id);
      expect(i.termos.length, i.id).toBeGreaterThan(0);
      expect(i.explicacao.length, i.id).toBeGreaterThan(10);
    }
  });

  it("os termos já estão normalizados (sem acento e em minúsculas)", () => {
    for (const i of INGREDIENTES) for (const t of i.termos) expect(normalizar(t), `${i.id}: ${t}`).toBe(t);
  });

  it("nenhum termo aparece em dois ingredientes", () => {
    const dono = new Map<string, string>();
    for (const i of INGREDIENTES)
      for (const t of i.termos) {
        expect(dono.get(t), `"${t}" em ${dono.get(t)} e ${i.id}`).toBeUndefined();
        dono.set(t, i.id);
      }
  });
});
