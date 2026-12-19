import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { buscarPorCodigo, buscarPorNome, ehCodigoDeBarras, ErroOpenFoodFacts } from "../src/openfoodfacts";

/** Respostas reais do Open Food Facts, salvas em tests/dados. */
const dados = (nome: string) => readFileSync(join(__dirname, "dados", `${nome}.json`), "utf8");

const responde = (corpo: string, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(corpo, { status, headers: { "Content-Type": "application/json" } }));

describe("ehCodigoDeBarras", () => {
  it("aceita EAN-13 e EAN-8 com dígito verificador certo", () => {
    expect(ehCodigoDeBarras("7622300989439")).toBe(true);
    expect(ehCodigoDeBarras("78948150")).toBe(true);
    expect(ehCodigoDeBarras("7 622300 989439")).toBe(true);
  });

  it("recusa dígito verificador errado, tamanhos estranhos e texto", () => {
    expect(ehCodigoDeBarras("7622300989438")).toBe(false);
    expect(ehCodigoDeBarras("12345")).toBe(false);
    expect(ehCodigoDeBarras("ins 120")).toBe(false);
  });
});

describe("buscarPorNome", () => {
  it("monta a busca filtrando o Brasil e lê os produtos", async () => {
    const buscador = responde(dados("busca-oreo"));
    const busca = await buscarPorNome('biscoito "oreo"', buscador);

    const url = new URL(String(buscador.mock.calls[0][0]));
    expect(url.host).toBe("search.openfoodfacts.org");
    expect(url.searchParams.get("q")).toBe('biscoito oreo countries:"en:brazil"');
    const cabecalhos = buscador.mock.calls[0][1]!.headers as Record<string, string>;
    expect(cabecalhos["User-Agent"]).toMatch(/^BotVegano\/1\.0 \(.+\)$/);

    expect(busca.total).toBe(28);
    expect(busca.produtos).toHaveLength(3);
    const [oreo] = busca.produtos;
    expect(oreo.nome).toBe("Biscoitos Oreo sabor Milkshake de Morango");
    expect(oreo.marcas).toEqual(["oreo"]);
    expect(oreo.ingredientes).toContain("CORANTE CARMIM");
    expect(oreo.link).toBe("https://br.openfoodfacts.org/produto/7622300989439");
  });

  it("põe primeiro os produtos que têm lista de ingredientes", async () => {
    const json = JSON.parse(dados("busca-oreo"));
    json.hits.reverse();
    const busca = await buscarPorNome("oreo", responde(JSON.stringify(json)));
    expect(busca.produtos[0].codigo).toBe("7622300989439");
    expect(busca.produtos.slice(1).map((p) => p.nome)).toEqual(["Bombom Oreo", "Picolé Oreo"]);
  });

  it("busca sem resultado devolve lista vazia", async () => {
    const busca = await buscarPorNome("xyzxyz", responde(dados("busca-vazia")));
    expect(busca.produtos).toEqual([]);
  });

  it("erro da base vira ErroOpenFoodFacts", async () => {
    await expect(buscarPorNome("oreo", responde("{}", 503))).rejects.toBeInstanceOf(ErroOpenFoodFacts);
    const caiu = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(buscarPorNome("oreo", caiu)).rejects.toBeInstanceOf(ErroOpenFoodFacts);
  });
});

describe("buscarPorCodigo", () => {
  it("lê o produto e prefere a lista em português", async () => {
    const buscador = responde(dados("produto-oreo"));
    const p = await buscarPorCodigo("7622300989439", buscador);
    expect(String(buscador.mock.calls[0][0])).toMatch(/^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/7622300989439\?/);
    expect(p).toMatchObject({ codigo: "7622300989439", nome: "Biscoitos Oreo sabor Milkshake de Morango", marcas: ["Oreo"] });
  });

  it("produto que não existe devolve null (com status 0 ou 404)", async () => {
    expect(await buscarPorCodigo("0000000000000", responde(dados("produto-nao-existe")))).toBeNull();
    expect(await buscarPorCodigo("0000000000000", responde(dados("produto-nao-existe"), 404))).toBeNull();
  });
});
