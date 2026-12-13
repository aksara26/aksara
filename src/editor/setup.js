import { basicSetup } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { temaAksara } from "../themes/aksara.js";

// Satu EditorView dipakai untuk semua tab. Setiap tab menyimpan EditorState
// sendiri, sehingga riwayat undo terpisah. Compartment dipakai agar bahasa dan
// tema bisa diganti tanpa membuat ulang state.
export function buatEditor({ parent, tema, onSave, onUpdate }) {
  const compartBahasa = new Compartment();
  const compartTema = new Compartment();

  const extensions = [
    basicSetup,
    compartTema.of(temaAksara[tema]),
    compartBahasa.of([]),
    keymap.of([
      indentWithTab,
      {
        key: "Mod-s",
        preventDefault: true,
        run: () => (onSave ? onSave() : false),
      },
    ]),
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
      view.dispatch({ effects: compartTema.reconfigure(temaAksara[namaTema]) });
    },
  };
}
