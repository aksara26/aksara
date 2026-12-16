// Pratinjau Markdown dan HTML di dalam iframe ber-sandbox. Sandbox kosong
// berarti skrip tidak berjalan dan iframe berada di origin opaque, sehingga
// dokumen yang dipratinjau tidak bisa menyentuh aplikasi atau localStorage.

export function jenisPratinjau(nama = "", bahasa = "") {
  const berkas = String(nama).split(/[\\/]/).pop() ?? "";
  const titik = berkas.lastIndexOf(".");
  const ekstensi = titik < 0 ? "" : berkas.slice(titik + 1).toLowerCase();

  if (["md", "markdown", "mdx"].includes(ekstensi)) return "markdown";
  if (["html", "htm"].includes(ekstensi)) return "html";

  const label = String(bahasa).toLowerCase();
  if (label.includes("markdown")) return "markdown";
  if (label.includes("html")) return "html";
  return null;
}

function gayaMarkdown() {
  const mode = document.documentElement.dataset.mode;
  const gelap = mode
    ? mode === "gelap"
    : document.documentElement.dataset.theme === "gelap";
  const latar = gelap ? "#0f172a" : "#ffffff";
  const teks = gelap ? "#e2e8f0" : "#1e293b";
  const redup = gelap ? "#94a3b8" : "#64748b";
  const garis = gelap ? "#1e293b" : "#e2e8f0";
  const aksen = gelap ? "#38bdf8" : "#0284c7";
  const kode = gelap ? "rgba(148, 163, 184, 0.14)" : "rgba(148, 163, 184, 0.18)";

  return `
    :root { color-scheme: ${gelap ? "dark" : "light"}; }
    body {
      margin: 0;
      padding: 1.5rem 1.75rem 3rem;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      font-size: 16px;
      line-height: 1.65;
      background: ${latar};
      color: ${teks};
    }
    h1, h2, h3, h4 { line-height: 1.25; margin: 1.4em 0 0.5em; }
    h1:first-child { margin-top: 0; }
    a { color: ${aksen}; }
    code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    code { background: ${kode}; padding: 0.1em 0.3em; border-radius: 0.25rem; font-size: 0.9em; }
    pre { background: ${kode}; padding: 0.85rem 1rem; border-radius: 0.45rem; overflow: auto; }
    pre code { background: none; padding: 0; }
    blockquote { margin: 0; padding-left: 1rem; border-left: 3px solid ${aksen}; color: ${redup}; }
    table { border-collapse: collapse; margin: 1rem 0; }
    th, td { border: 1px solid ${garis}; padding: 0.35rem 0.6rem; text-align: left; }
    img { max-width: 100%; height: auto; }
    hr { border: none; border-top: 1px solid ${garis}; margin: 1.5rem 0; }
  `;
}

export async function bukaPratinjau({ nama, bahasa = "", teks, onPesan = () => {} }) {
  const jenis = jenisPratinjau(nama, bahasa);
  if (!jenis) {
    onPesan("Pratinjau hanya tersedia untuk Markdown dan HTML.");
    return false;
  }

  let isi = teks;
  if (jenis === "markdown") {
    const { marked } = await import("marked");
    const badan = marked.parse(teks);
    isi = `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>${gayaMarkdown()}</style></head><body>${badan}</body></html>`;
  }

  const dialog = document.createElement("dialog");
  dialog.className = "pratinjau-aksara";

  const kepala = document.createElement("div");
  kepala.className = "pratinjau-kepala";

  const judul = document.createElement("h2");
  judul.textContent = `Pratinjau: ${nama}`;

  const tutup = document.createElement("button");
  tutup.type = "button";
  tutup.textContent = "Tutup";
  tutup.addEventListener("click", () => dialog.close());

  kepala.append(judul, tutup);

  const bingkai = document.createElement("iframe");
  bingkai.className = "bingkai-pratinjau";
  bingkai.title = `Pratinjau ${nama}`;
  // Sandbox tanpa allow-scripts: dokumen tidak bisa menjalankan skrip.
  bingkai.setAttribute("sandbox", "");
  bingkai.setAttribute("referrerpolicy", "no-referrer");
  bingkai.srcdoc = isi;

  dialog.append(kepala, bingkai);
  document.body.append(dialog);

  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.showModal();
  return true;
}
