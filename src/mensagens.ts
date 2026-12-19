import { ehCodigoDeBarras } from "./openfoodfacts";
import { acharIngrediente } from "./respostas";
import { normalizar } from "./scanner/analisar";
import type { Ingrediente } from "./scanner/ingredientes";

/** O que a pessoa mandou como texto. */
export type Pedido =
  | { tipo: "codigo"; codigo: string }
  | { tipo: "lista"; texto: string }
  | { tipo: "ingrediente"; ingrediente: Ingrediente }
  | { tipo: "produto"; nome: string }
  | { tipo: "curto" };

/**
 * Decide o que fazer com uma mensagem de texto:
 *
 * 1. só números com dígito verificador válido: código de barras;
 * 2. tem "ingredientes:" ou parece uma lista (3 vírgulas ou mais): analisa direto;
 * 3. é exatamente o nome de um ingrediente ("carmim", "INS 120"): explica;
 * 4. o resto é nome de produto.
 */
export function entender(texto: string): Pedido {
  const limpo = texto.trim();
  if (ehCodigoDeBarras(limpo)) return { tipo: "codigo", codigo: limpo.replace(/[\s.-]/g, "") };

  const norm = normalizar(limpo);
  const virgulas = (norm.match(/,/g) ?? []).length;
  if (/(?<![a-z])(ingredientes?|ingredients|composicao)\s*:/.test(norm) || virgulas >= 3) {
    return { tipo: "lista", texto: limpo };
  }

  const ingrediente = acharIngrediente(limpo);
  if (ingrediente) return { tipo: "ingrediente", ingrediente };

  if ((norm.match(/[a-z0-9]/g) ?? []).length < 3) return { tipo: "curto" };
  return { tipo: "produto", nome: limpo.slice(0, 120) };
}
