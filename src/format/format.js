// Formatter memakai Prettier standalone di browser. Prettier dan pluginnya
// dimuat dinamis, jadi bundel awal editor tetap kecil dan pengguna yang tidak
// pernah memformat tidak membayar biaya unduhnya.

import { pilihParser } from "./parsers.js";

const cachePlugin = new Map();

async function pluginUntuk(parser) {
  if (cachePlugin.has(parser)) return cachePlugin.get(parser);

  let janji;
  switch (parser) {
    case "babel":
    case "json":
    case "json5":
      janji = Promise.all([
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
      ]);
      break;
    case "typescript":
      janji = Promise.all([
        import("prettier/plugins/typescript"),
        import("prettier/plugins/estree"),
      ]);
      break;
    case "css":
    case "scss":
    case "less":
      janji = Promise.all([import("prettier/plugins/postcss")]);
      break;
    case "html":
    case "vue":
      // Plugin tambahan dipakai untuk blok <script> dan <style> di dalam HTML
      // serta komponen Vue.
      janji = Promise.all([
        import("prettier/plugins/html"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
        import("prettier/plugins/postcss"),
      ]);
      break;
    case "markdown":
    case "mdx":
      janji = Promise.all([import("prettier/plugins/markdown")]);
      break;
    case "yaml":
      janji = Promise.all([import("prettier/plugins/yaml")]);
      break;
    default:
      throw new Error(`Parser "${parser}" belum didukung.`);
  }

  janji = janji.catch((galat) => {
    // Jangan simpan kegagalan muat; percobaan berikutnya boleh mengulang.
    cachePlugin.delete(parser);
    throw galat;
  });

  cachePlugin.set(parser, janji);
  return janji;
}

export async function formatTeks({ teks, nama, bahasa = "", ukuranTab = 2 }) {
  const parser = pilihParser(nama, bahasa);
  if (!parser) {
    throw new Error(
      "Format belum tersedia untuk bahasa ini. Yang didukung: JavaScript, TypeScript, CSS/SCSS/LESS, HTML/Vue, JSON, Markdown, dan YAML.",
    );
  }

  const [prettier, plugin] = await Promise.all([
    import("prettier/standalone"),
    pluginUntuk(parser),
  ]);

  const hasil = await prettier.format(teks, {
    parser,
    plugins: plugin,
    tabWidth: ukuranTab,
    printWidth: 100,
    endOfLine: "lf",
  });

  return { teks: hasil, parser };
}
