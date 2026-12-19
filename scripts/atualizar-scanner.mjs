// Copia a análise de ingredientes do scanner-vegano para src/scanner.
// O bot e o site usam o mesmo código: quando a lista de ingredientes muda lá,
// rode `npm run scanner` aqui, depois `npm test`.
// Uso: npm run scanner [ref]   (ref = branch, tag ou commit; padrão main)
import { writeFile } from "node:fs/promises";

const ref = process.argv[2] ?? "main";
const base = `https://raw.githubusercontent.com/ggramosa/scanner-vegano/${ref}/src`;
const arquivos = {
  "lib/analisar.ts": "analisar.ts",
  "lib/ingredientes.ts": "ingredientes.ts",
  "lib/marcas.ts": "marcas.ts",
  "data/marcas.json": "data/marcas.json",
};

for (const [origem, destino] of Object.entries(arquivos)) {
  const resposta = await fetch(`${base}/${origem}`);
  if (!resposta.ok) throw new Error(`${origem}: ${resposta.status}`);
  let texto = await resposta.text();
  if (destino === "marcas.ts") texto = texto.replace("../data/marcas.json", "./data/marcas.json");
  await writeFile(new URL(`../src/scanner/${destino}`, import.meta.url), texto);
  console.log(`src/scanner/${destino}`);
}
