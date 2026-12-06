// Text the script writes into the page, in English and Brazilian Portuguese. The page's <html lang> picks the set;
// the Portuguese page itself is made at build time from index.html (see i18n/pt-br.mjs and vite.config.js).
// Icon names, tags and weights stay in English everywhere: they are the API (<House weight="bold" />).
const PT = document.documentElement.lang.toLowerCase().startsWith("pt");
const n = (x) => x.toLocaleString(PT ? "pt-BR" : "en-US");

export const t = PT
  ? {
      copyBlocked: "O navegador bloqueou a cópia",
      results: (k) => `${n(k)} ${k === 1 ? "resultado" : "resultados"}`,
      icons: (k) => `${n(k)} ícones`,
      showAll: (k) => `Mostrar os ${n(k)} ícones`,
      noMatch: (q) => `Nenhum ícone para "${q}". Os nomes e as tags estão em inglês: tente uma palavra como arrow, user ou file.`,
      adSpace: "Espaço de anúncio (AdSense ou Carbon). Aparece só nesta prévia, até um id de anúncio ser definido.",
      npmSoon: "Os pacotes npm ainda não saíram. Até lá, abra qualquer ícone acima para copiar ou baixar em SVG, SVG raw ou PNG.",
      snippets: ["React", "Já usa o Phosphor? Troque sem mudar o código", "Como usar", "Arquivos SVG simples"],
      copy: "Copiar",
      failed: "Não carregou",
      failedText: "Os dados dos ícones não carregaram. Confira a sua conexão e recarregue a página.",
    }
  : {
      copyBlocked: "Copy was blocked by the browser",
      results: (k) => `${n(k)} result${k === 1 ? "" : "s"}`,
      icons: (k) => `${n(k)} icons`,
      showAll: (k) => `Show all ${n(k)} icons`,
      noMatch: (q) => `No icons match "${q}". Try a shorter word, or a tag such as arrow, user or file.`,
      adSpace: "Ad space (AdSense or Carbon). Shown here only in the preview, until an ad id is set.",
      npmSoon: "The npm packages are not out yet. Until then, open any icon above to copy it or download it as SVG, raw SVG or PNG.",
      snippets: ["React", "Already on Phosphor? Swap in place", "Use it", "Plain SVG files"],
      copy: "Copy",
      failed: "Failed to load",
      failedText: "The icon data did not load. Check your connection and reload the page.",
    };
