import { basicSetup } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { temaAksara } from "../themes/aksara.js";

const compartmentBahasa = new Compartment();
const compartmentTema = new Compartment();

// Diasumsikan satu editor per halaman. Jika nanti ada tab, array ini harus
// disimpan per EditorView, bukan di tingkat modul.
let extensions = [];

export function createEditor({ parent, tema, onSave, onUpdate }) {
  extensions = [
    basicSetup,
    compartmentTema.of(temaAksara[tema]),
    compartmentBahasa.of([]),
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

  return new EditorView({
    state: EditorState.create({ doc: "", extensions }),
    parent,
  });
}

// Mengganti dokumen sekaligus mengosongkan riwayat undo. Ini disengaja:
// membuka berkas baru bukan kelanjutan dari berkas sebelumnya.
export function gantiDokumen(view, teks) {
  view.setState(EditorState.create({ doc: teks, extensions }));
}

export function pasangBahasa(view, support) {
  view.dispatch({ effects: compartmentBahasa.reconfigure(support) });
}

export function pasangTema(view, namaTema) {
  view.dispatch({ effects: compartmentTema.reconfigure(temaAksara[namaTema]) });
}
