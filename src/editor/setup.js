import { basicSetup } from "codemirror";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { temaDari } from "../themes/aksara.js";

// Satu EditorView dipakai untuk semua tab. Setiap tab menyimpan EditorState
// sendiri, sehingga riwayat undo terpisah. Compartment dipakai agar bahasa,
// tema, dan pengaturan tampilan bisa diganti tanpa membuat ulang state.
//
// Pintasan perintah tidak dipasang di sini: main.js mencocokkannya sekali di
// tingkat window agar tetap bekerja saat fokus berada di panel lain.
export function buatEditor({ parent, tema, pengaturan, onUpdate }) {
  const compartBahasa = new Compartment();
  const compartTema = new Compartment();
  const compartTampilan = new Compartment();

  function ekstensiTampilan({ ukuranFont, ukuranTab, bungkusBaris }) {
    return [
      Prec.highest(EditorState.tabSize.of(ukuranTab)),
      Prec.high(indentUnit.of(" ".repeat(ukuranTab))),
      EditorView.theme({
        "&": { fontSize: `${ukuranFont}px` },
        ".cm-content": { fontSize: "inherit" },
        ".cm-gutters": { fontSize: "inherit" },
      }),
      bungkusBaris ? EditorView.lineWrapping : [],
    ];
  }

  const tampilanAwal = pengaturan ?? {
    ukuranFont: 14,
    ukuranTab: 2,
    bungkusBaris: false,
  };

  const extensions = [
    basicSetup,
    compartTema.of(temaDari(tema)),
    compartBahasa.of([]),
    compartTampilan.of(ekstensiTampilan(tampilanAwal)),
    keymap.of([indentWithTab]),
    EditorView.updateListener.of((update) => onUpdate && onUpdate(update)),
  ];

  const view = new EditorView({
    state: EditorState.create({ doc: "", extensions }),
    parent,
  });

  return {
    view,
    stateBaru(doc) {
      return EditorState.create({ doc, extensions });
    },
    pasangBahasa(support) {
      view.dispatch({ effects: compartBahasa.reconfigure(support) });
    },
    pasangTema(namaTema) {
      view.dispatch({ effects: compartTema.reconfigure(temaDari(namaTema)) });
    },
    pasangTampilan(pengaturanBaru) {
      view.dispatch({
        effects: compartTampilan.reconfigure(ekstensiTampilan(pengaturanBaru)),
      });
    },
  };
}
