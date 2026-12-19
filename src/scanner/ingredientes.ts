/**
 * Ingredientes de origem animal que aparecem em rótulos brasileiros de
 * alimentos e cosméticos.
 *
 * - `animal`: sempre vem de animal (ou quase sempre, como o coalho).
 * - `talvez`: pode vir de animal ou de planta/síntese. O rótulo quase nunca diz,
 *   então o produto fica como "verificar com a marca".
 *
 * Os termos são escritos sem acento e em minúsculas, do jeito que ficam depois
 * de `normalizar()`. Códigos INS (alimentos) e CI (cosméticos) também entram.
 */

export type Origem = "animal" | "talvez";

export interface Ingrediente {
  id: string;
  nome: string;
  origem: Origem;
  /** De onde vem, em uma frase curta. */
  explicacao: string;
  termos: string[];
}

export const INGREDIENTES: Ingrediente[] = [
  // Leite e derivados
  {
    id: "leite",
    nome: "Leite",
    origem: "animal",
    explicacao: "Leite de vaca, cabra ou búfala, ou um derivado dele.",
    termos: [
      "leite", "leite em po", "leite integral", "leite desnatado", "leite em po integral",
      "leite em po desnatado", "leite condensado", "leite de cabra", "leite de bufala",
      "derivados de leite", "derivados do leite", "leite e derivados", "solidos de leite", "solidos lacteos",
      "composto lacteo", "bebida lactea", "mistura lactea", "permeado de leite",
      "permeado de soro", "lacteo", "lacteos",
    ],
  },
  {
    id: "soro-de-leite",
    nome: "Soro de leite",
    origem: "animal",
    explicacao: "Parte líquida que sobra quando se faz queijo. Whey é o nome em inglês.",
    termos: [
      "soro de leite", "soro de leite em po", "soro lacteo", "whey", "whey protein",
      "proteina do soro", "proteina do soro de leite", "proteinas do soro",
    ],
  },
  {
    id: "lactose",
    nome: "Lactose",
    origem: "animal",
    explicacao: "Açúcar do leite.",
    termos: ["lactose"],
  },
  {
    id: "caseina",
    nome: "Caseína",
    origem: "animal",
    explicacao: "Principal proteína do leite. Aparece também como caseinato.",
    termos: [
      "caseina", "caseinato", "caseinato de sodio", "caseinato de calcio",
      "caseinato de potassio", "casein", "proteina lactea", "proteinas lacteas",
      "proteina do leite", "proteinas do leite",
    ],
  },
  {
    id: "lactoalbumina",
    nome: "Lactoalbumina",
    origem: "animal",
    explicacao: "Proteína do soro do leite.",
    termos: ["lactoalbumina", "lactoglobulina", "lactoferrina"],
  },
  {
    id: "manteiga",
    nome: "Manteiga",
    origem: "animal",
    explicacao: "Gordura do leite. Ghee é manteiga clarificada.",
    termos: [
      "manteiga", "manteiga sem sal", "gordura de manteiga", "oleo de manteiga",
      "gordura lactea", "ghee", "butterfat", "lactis proteinum",
    ],
  },
  {
    id: "creme-de-leite",
    nome: "Creme de leite",
    origem: "animal",
    explicacao: "Gordura do leite separada do resto.",
    termos: ["creme de leite", "nata", "chantilly"],
  },
  {
    id: "queijo",
    nome: "Queijo",
    origem: "animal",
    explicacao: "Feito de leite, quase sempre com coalho animal.",
    termos: [
      "queijo", "queijos", "queijo parmesao", "queijo mussarela", "queijo mucarela",
      "requeijao", "ricota", "cream cheese", "parmesao", "mussarela", "mucarela",
    ],
  },
  {
    id: "iogurte",
    nome: "Iogurte",
    origem: "animal",
    explicacao: "Leite fermentado.",
    termos: ["iogurte", "iogurte em po", "leite fermentado", "coalhada", "kefir"],
  },
  // Ovos
  {
    id: "ovo",
    nome: "Ovo",
    origem: "animal",
    explicacao: "Ovo de galinha ou parte dele.",
    termos: [
      "ovo", "ovos", "ovo de galinha", "ovos de galinha", "ovo em po", "ovo integral", "ovo integral em po", "ovos pasteurizados",
      "clara", "claras", "clara de ovo", "clara em po", "gema", "gemas", "gema de ovo", "egg",
    ],
  },
  {
    id: "albumina",
    nome: "Albumina",
    origem: "animal",
    explicacao: "Proteína da clara do ovo.",
    termos: ["albumina", "ovoalbumina", "ovalbumina", "albumen", "albumina de ovo"],
  },
  {
    id: "lisozima",
    nome: "Lisozima (INS 1105)",
    origem: "animal",
    explicacao: "Conservante tirado da clara do ovo.",
    termos: ["lisozima", "lisozima de ovo", "ins 1105", "e1105", "e 1105"],
  },
  // Abelhas
  {
    id: "mel",
    nome: "Mel",
    origem: "animal",
    explicacao: "Produzido por abelhas.",
    termos: ["mel", "mel de abelha", "mel de abelhas", "honey", "mel silvestre"],
  },
  {
    id: "propolis",
    nome: "Própolis",
    origem: "animal",
    explicacao: "Resina coletada e transformada por abelhas.",
    termos: ["propolis", "extrato de propolis", "propolis extract"],
  },
  {
    id: "geleia-real",
    nome: "Geleia real",
    origem: "animal",
    explicacao: "Secreção das abelhas operárias.",
    termos: ["geleia real", "royal jelly"],
  },
  {
    id: "cera-de-abelha",
    nome: "Cera de abelha (INS 901)",
    origem: "animal",
    explicacao: "Cera produzida por abelhas. Em cosméticos aparece como cera alba ou beeswax.",
    termos: [
      "cera de abelha", "cera de abelhas", "cera alba", "beeswax", "ins 901", "e901",
      "e 901", "cera flava", "cera branca de abelha", "cera amarela de abelha",
    ],
  },
  // Carnes e gorduras
  {
    id: "gelatina",
    nome: "Gelatina",
    origem: "animal",
    explicacao: "Feita de pele e ossos de porco ou boi.",
    termos: ["gelatina", "gelatina animal", "gelatina bovina", "gelatina suina", "gelatin", "gelatine", "ins 441"],
  },
  {
    id: "colageno",
    nome: "Colágeno",
    origem: "animal",
    explicacao: "Proteína da pele, ossos ou escamas de animais.",
    termos: [
      "colageno", "colageno hidrolisado", "peptideos de colageno", "collagen",
      "hydrolyzed collagen", "soluble collagen",
    ],
  },
  {
    id: "carne",
    nome: "Carne",
    origem: "animal",
    explicacao: "Carne ou derivado de carne.",
    termos: [
      "carne", "carne bovina", "carne suina", "carne de frango", "carne mecanicamente separada",
      "frango", "galinha", "peito de frango", "pele de frango", "bovina", "suina", "bovino", "suino",
      "porco", "toucinho", "bacon", "presunto", "linguica", "salame", "peru", "pernil",
      "figado", "miudos", "visceras", "pele suina", "carne de sol", "charque",
    ],
  },
  {
    id: "caldo-de-carne",
    nome: "Caldo ou extrato de carne",
    origem: "animal",
    explicacao: "Concentrado feito de carne, frango ou ossos.",
    termos: [
      "caldo de carne", "caldo de galinha", "caldo de frango", "extrato de carne",
      "extrato de frango", "gordura de frango", "caldo de osso",
      "caldo de peixe", "extrato de peixe", "plasma bovino", "plasma suino",
    ],
  },
  {
    id: "gordura-animal",
    nome: "Gordura animal",
    origem: "animal",
    explicacao: "Banha (porco) ou sebo (boi).",
    termos: [
      "banha", "banha de porco", "gordura suina", "gordura bovina", "gordura animal",
      "sebo", "sebo bovino", "tallow", "lard", "oleo de mocoto", "mocoto",
    ],
  },
  {
    id: "sangue",
    nome: "Sangue",
    origem: "animal",
    explicacao: "Sangue de animal ou proteína tirada dele.",
    termos: ["sangue", "sangue bovino", "sangue suino", "hemoglobina"],
  },
  {
    id: "osso",
    nome: "Osso",
    origem: "animal",
    explicacao: "Ossos moídos ou calcinados, usados como fonte de cálcio.",
    termos: ["farinha de osso", "fosfato de osso", "cinza de osso", "tutano", "carvao de osso"],
  },
  // Peixes e frutos do mar
  {
    id: "peixe",
    nome: "Peixe",
    origem: "animal",
    explicacao: "Peixe ou derivado.",
    termos: [
      "peixe", "peixes", "anchova", "anchovas", "atum", "sardinha", "bacalhau", "salmao",
      "tilapia", "merluza", "pescada", "surimi", "molho de peixe", "fish", "fish oil",
    ],
  },
  {
    id: "frutos-do-mar",
    nome: "Frutos do mar",
    origem: "animal",
    explicacao: "Camarão, siri, lula e outros.",
    termos: [
      "camarao", "camaroes", "siri", "caranguejo", "lagosta", "lula", "polvo", "mexilhao",
      "ostra", "molho de ostra", "marisco", "mariscos", "crustaceo", "crustaceos", "moluscos",
    ],
  },
  {
    id: "oleo-de-peixe",
    nome: "Óleo de peixe",
    origem: "animal",
    explicacao: "Óleo tirado de peixes. Fonte comum de ômega 3.",
    termos: ["oleo de peixe", "oleo de figado de bacalhau", "oleo de sardinha", "oleo de atum"],
  },
  {
    id: "cola-de-peixe",
    nome: "Cola de peixe",
    origem: "animal",
    explicacao: "Feita da bexiga natatória de peixes. Usada para clarear vinho e cerveja.",
    termos: ["cola de peixe", "isinglass", "ictiocola"],
  },
  {
    id: "esqualeno",
    nome: "Esqualeno de tubarão",
    origem: "animal",
    explicacao: "Óleo do fígado de tubarão.",
    termos: ["oleo de figado de tubarao", "esqualeno de tubarao", "shark liver oil"],
  },
  // Insetos e outros
  {
    id: "carmim",
    nome: "Carmim (INS 120)",
    origem: "animal",
    explicacao: "Corante vermelho feito da cochonilha, um inseto. Em cosméticos aparece como CI 75470.",
    termos: [
      "carmim", "carmin", "carmine", "cochonilha", "acido carminico", "ins 120", "e120",
      "e 120", "ci 75470", "ci75470", "carmim de cochonilha", "corante carmim", "natural red 4",
    ],
  },
  {
    id: "goma-laca",
    nome: "Goma-laca (INS 904)",
    origem: "animal",
    explicacao: "Resina secretada por um inseto. Dá brilho a balas e frutas.",
    termos: ["goma laca", "gomalaca", "shellac", "ins 904", "e904", "e 904", "resina de laca"],
  },
  {
    id: "lanolina",
    nome: "Lanolina",
    origem: "animal",
    explicacao: "Gordura da lã de ovelha.",
    termos: [
      "lanolina", "lanolin", "lanolin alcohol", "alcool de lanolina", "lanolina anidra",
      "oleo de lanolina", "adeps lanae", "cera de la",
    ],
  },
  {
    id: "queratina",
    nome: "Queratina",
    origem: "animal",
    explicacao: "Proteína de penas, chifres, cascos e lã.",
    termos: ["queratina", "keratin", "queratina hidrolisada", "hydrolyzed keratin"],
  },
  {
    id: "elastina",
    nome: "Elastina",
    origem: "animal",
    explicacao: "Proteína do tecido de animais, geralmente boi.",
    termos: ["elastina", "elastin", "hydrolyzed elastin"],
  },
  {
    id: "seda",
    nome: "Seda",
    origem: "animal",
    explicacao: "Fibra do casulo do bicho-da-seda. Sericina e fibroína são proteínas dela.",
    termos: [
      "seda", "proteina da seda", "proteina de seda", "silk", "silk amino acids",
      "hydrolyzed silk", "sericina", "sericin", "fibroina",
    ],
  },
  {
    id: "guanina",
    nome: "Guanina (CI 75170)",
    origem: "animal",
    explicacao: "Brilho perolado tirado de escamas de peixe.",
    termos: ["guanina", "guanine", "ci 75170", "ci75170", "essencia de perola", "pearl essence"],
  },
  {
    id: "muco-de-caracol",
    nome: "Muco de caracol",
    origem: "animal",
    explicacao: "Secreção de caracol, comum em cosméticos coreanos.",
    termos: [
      "muco de caracol", "baba de caracol", "snail secretion filtrate", "snail mucin",
      "secrecao de caracol",
    ],
  },
  {
    id: "quitosana",
    nome: "Quitosana",
    origem: "animal",
    explicacao: "Feita da casca de camarão e caranguejo.",
    termos: ["quitosana", "chitosan", "quitina", "chitin"],
  },
  {
    id: "coalho",
    nome: "Coalho",
    origem: "animal",
    explicacao: "Enzima do estômago de bezerros. Existe versão microbiana, mas o rótulo costuma dizer quando é.",
    termos: ["coalho", "coalho animal", "renina", "quimosina animal", "rennet", "pepsina"],
  },
  {
    id: "placenta",
    nome: "Placenta",
    origem: "animal",
    explicacao: "Extrato de placenta animal, usado em cosméticos capilares.",
    termos: ["placenta", "extrato de placenta", "placental protein"],
  },
  {
    id: "almiscar",
    nome: "Almíscar e civeta",
    origem: "animal",
    explicacao: "Secreções de animais usadas em perfumes.",
    termos: ["almiscar animal", "civeta", "civet", "castoreum", "castoreo", "ambar gris", "ambergris"],
  },

  // Podem ser animais ou não
  {
    id: "mono-diglicerideos",
    nome: "Mono e diglicerídeos (INS 471)",
    origem: "talvez",
    explicacao: "Emulsificante que pode vir de gordura vegetal ou animal.",
    termos: [
      "mono e diglicerideos", "mono e digliceridos", "monoglicerideos", "diglicerideos",
      "monogliceridos", "mono e diglicerideos de acidos graxos", "ins 471", "e471", "e 471",
      "esteres de mono e diglicerideos", "ins 472", "ins 472e", "ins 472c", "ins 472b",
    ],
  },
  {
    id: "acido-estearico",
    nome: "Ácido esteárico e estearatos (INS 570, 470)",
    origem: "talvez",
    explicacao: "Gordura que pode ser de palma ou de sebo animal.",
    termos: [
      "acido estearico", "stearic acid", "ins 570", "e570", "estearato", "estearato de magnesio",
      "estearato de calcio", "magnesium stearate", "ins 470", "ins 470b", "estearoil lactilato",
      "estearoil 2 lactil lactato de sodio", "estearoil lactilato de sodio", "ins 481", "ins 482",
    ],
  },
  {
    id: "glicerina",
    nome: "Glicerina (INS 422)",
    origem: "talvez",
    explicacao: "Pode vir de óleo vegetal ou de gordura animal. Hoje costuma ser vegetal.",
    termos: ["glicerina", "glicerol", "glycerin", "glycerine", "ins 422", "e422"],
  },
  {
    id: "vitamina-d3",
    nome: "Vitamina D3",
    origem: "talvez",
    explicacao: "Quase sempre é feita de lanolina (lã de ovelha). Existe versão de líquen.",
    termos: ["vitamina d3", "vitamina d 3", "colecalciferol", "cholecalciferol"],
  },
  {
    id: "omega-3",
    nome: "Ômega 3, DHA e EPA",
    origem: "talvez",
    explicacao: "Pode vir de peixe ou de algas.",
    termos: ["omega 3", "dha", "epa", "acido docosahexaenoico"],
  },
  {
    id: "l-cisteina",
    nome: "L-cisteína (INS 920)",
    origem: "talvez",
    explicacao: "Usada em pães. Pode ser feita de penas de pato ou por fermentação.",
    termos: ["l cisteina", "cisteina", "ins 920", "e920", "cloridrato de l cisteina"],
  },
  {
    id: "aroma-natural",
    nome: "Aroma natural",
    origem: "talvez",
    explicacao: "A lei não obriga a dizer a fonte. Pode ter origem animal, como aroma de carne ou de manteiga.",
    termos: ["aroma natural", "aromatizante natural", "aromas naturais", "aroma natural de manteiga"],
  },
  {
    id: "lecitina",
    nome: "Lecitina (sem fonte)",
    origem: "talvez",
    explicacao: "Quase sempre é de soja ou girassol, mas pode ser de ovo. Quando o rótulo diz a fonte, não aparece aqui.",
    termos: ["lecitina", "lecithin", "ins 322", "e322"],
  },
  {
    id: "esqualano",
    nome: "Esqualano",
    origem: "talvez",
    explicacao: "Hoje costuma vir de oliva ou cana, mas pode vir de fígado de tubarão.",
    termos: ["esqualano", "esqualeno", "squalane", "squalene"],
  },
  {
    id: "acido-hialuronico",
    nome: "Ácido hialurônico",
    origem: "talvez",
    explicacao: "Hoje costuma ser feito por fermentação, mas já foi tirado de crista de galo.",
    termos: ["acido hialuronico", "hialuronato de sodio", "hyaluronic acid", "sodium hyaluronate"],
  },
  {
    id: "colesterol",
    nome: "Colesterol",
    origem: "talvez",
    explicacao: "Em cosméticos, geralmente vem de lanolina.",
    termos: ["colesterol", "cholesterol"],
  },
  {
    id: "fosfato-de-calcio",
    nome: "Fosfato de cálcio (INS 341)",
    origem: "talvez",
    explicacao: "Quase sempre mineral, mas pode ser feito de ossos.",
    termos: ["fosfato de calcio", "fosfato tricalcico", "ins 341", "ins 341iii", "e341"],
  },
  {
    id: "acidos-graxos",
    nome: "Ácidos graxos (sem fonte)",
    origem: "talvez",
    explicacao: "Gordura que pode ser vegetal ou animal quando o rótulo não diz.",
    termos: ["acidos graxos", "sais de acidos graxos", "ins 470a", "tallowate", "sodium tallowate"],
  },
];

/**
 * Expressões que parecem de origem animal, mas não são. Elas são apagadas do
 * texto antes da busca, para "leite de coco" não ser lido como "leite".
 */
export const FALSOS_POSITIVOS: string[] = [
  // "leite de X" e "manteiga de X" vegetais
  "leite de coco", "leite de soja", "leite de aveia", "leite de amendoas", "leite de amendoa",
  "leite de arroz", "leite de castanha", "leite de castanhas", "leite de castanha de caju",
  "leite de castanha do para", "leite de amendoim", "leite de ervilha", "leite de gergelim",
  "leite de coco em po", "leite vegetal", "leite de magnesia", "leite de rosas", "leite de colonia",
  "bebida vegetal", "manteiga de cacau", "manteiga de karite", "manteiga de shea",
  "manteiga de amendoim", "manteiga de manga", "manteiga de murumuru", "manteiga de cupuacu",
  "manteiga de tucuma", "manteiga de ucuuba", "manteiga de bacuri", "manteiga de castanha",
  "manteiga de coco", "manteiga de abacate", "manteiga vegetal", "shea butter", "cocoa butter",
  "mango butter", "creme vegetal", "creme de arroz", "creme de coco", "creme de cacau",
  "creme de avela", "queijo vegetal", "queijo vegano", "queijo de castanha", "requeijao vegetal",
  "requeijao vegano", "iogurte vegetal", "iogurte de coco", "nata vegetal", "chantilly vegetal",
  "carne vegetal", "carne de soja", "carne de jaca", "proteina vegetal", "gelatina vegetal",
  "gelatina de agar", "colageno vegano", "colageno vegetal", "queratina vegetal", "queratina vegana",
  "seda vegetal", "mel de cana", "mel de engenho", "mel de agave", "mel de arroz", "mel de tamara",
  "cera de carnauba", "cera de candelila", "cera de girassol", "cera de arroz", "cera vegetal",
  "ovo vegetal", "ovo vegano", "substituto de ovo", "sabor de queijo vegano",
  // lecitina com fonte vegetal declarada
  "lecitina de soja", "lecitina de girassol", "lecitina de canola", "soy lecithin",
  "sunflower lecithin", "lecitina vegetal",
  // glicerina e derivados com fonte vegetal declarada
  "glicerina vegetal", "glicerol vegetal", "vegetable glycerin",
  "mono e diglicerideos de acidos graxos de origem vegetal", "acidos graxos vegetais",
  "acido estearico vegetal", "estearato vegetal", "esqualano vegetal", "esqualano de oliva",
  "esqualano de cana", "vitamina d3 vegana", "vitamina d3 de liquen", "omega 3 de algas",
  "dha de algas", "oleo de algas", "aroma natural de baunilha", "aroma natural de limao",
  "aroma natural de laranja", "aroma natural de morango", "aroma natural de menta",
  "aroma natural de hortela", "aroma natural de canela", "aroma natural de coco",
  // palavras com termos dentro que não são ingredientes
  "acucar de leite de coco", "doce de leite de coco", "coalho microbiano", "coalho vegetal", "coagulante microbiano", "renina microbiana",
  "quimosina microbiana", "quimosina obtida por fermentacao", "fosfato de calcio mineral",
  "peixinho da horta",
];

/** Frases que anunciam a lista de ingredientes num rótulo. */
export const INICIO_INGREDIENTES = [
  "ingredientes", "ingrediente", "ingredients", "composicao", "lista de ingredientes",
];

/** Frases que encerram a lista: o que vem depois é tabela nutricional, modo de uso etc. */
export const FIM_INGREDIENTES = [
  "informacao nutricional", "informacoes nutricionais", "modo de usar", "modo de uso",
  "modo de preparo", "conservacao", "conservar em", "validade", "lote", "fabricado por",
  "distribuido por", "sac", "precaucoes", "precaucao", "advertencias", "advertencia",
  "indicacao", "peso liquido", "conteudo liquido",
];
