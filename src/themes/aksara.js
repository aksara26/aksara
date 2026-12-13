import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

// Warna diambil dari variabel CSS di styles.css.
const kerangka = {
  "&": {
    height: "100%",
    backgroundColor: "var(--editor-bg)",
    color: "var(--editor-fg)",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-content": {
    fontFamily: "var(--font-editor)",
    fontSize: "var(--ukuran-font)",
    caretColor: "var(--editor-caret)",
  },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--editor-caret)" },
  ".cm-selectionBackground, .cm-content ::selection": {
    backgroundColor: "var(--editor-selection) !important",
  },
  ".cm-gutters": {
    backgroundColor: "var(--editor-bg)",
    color: "var(--editor-gutter)",
    border: "none",
  },
  ".cm-activeLine": { backgroundColor: "var(--editor-active-line)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--editor-active-line)" },
  ".cm-panels": {
    backgroundColor: "var(--editor-bg)",
    color: "var(--editor-fg)",
    borderTop: "1px solid var(--garis)",
  },
  ".cm-searchMatch": { backgroundColor: "var(--editor-match)" },
  ".cm-tooltip": {
    backgroundColor: "var(--editor-bg)",
    color: "var(--editor-fg)",
    border: "1px solid var(--garis)",
  },
};

const tampilanGelap = EditorView.theme(kerangka, { dark: true });
const tampilanTerang = EditorView.theme(kerangka, { dark: false });

const warnaGelap = HighlightStyle.define([
  { tag: t.keyword, color: "#c084fc" },
  { tag: t.string, color: "#86efac" },
  { tag: t.number, color: "#fdba74" },
  { tag: t.bool, color: "#fdba74" },
  { tag: t.comment, color: "#64748b", fontStyle: "italic" },
  { tag: t.function(t.variableName), color: "#7dd3fc" },
  { tag: t.definition(t.variableName), color: "#e2e8f0" },
  { tag: t.typeName, color: "#5eead4" },
  { tag: t.className, color: "#5eead4" },
  { tag: t.propertyName, color: "#93c5fd" },
  { tag: t.tagName, color: "#fca5a5" },
  { tag: t.attributeName, color: "#fdba74" },
  { tag: t.operator, color: "#94a3b8" },
  { tag: t.invalid, color: "#f87171" },
]);

const warnaTerang = HighlightStyle.define([
  { tag: t.keyword, color: "#7c3aed" },
  { tag: t.string, color: "#15803d" },
  { tag: t.number, color: "#c2410c" },
  { tag: t.bool, color: "#c2410c" },
  { tag: t.comment, color: "#94a3b8", fontStyle: "italic" },
  { tag: t.function(t.variableName), color: "#0369a1" },
  { tag: t.definition(t.variableName), color: "#1e293b" },
  { tag: t.typeName, color: "#0f766e" },
  { tag: t.className, color: "#0f766e" },
  { tag: t.propertyName, color: "#1d4ed8" },
  { tag: t.tagName, color: "#b91c1c" },
  { tag: t.attributeName, color: "#c2410c" },
  { tag: t.operator, color: "#475569" },
  { tag: t.invalid, color: "#dc2626" },
]);

export const temaAksara = {
  gelap: [tampilanGelap, syntaxHighlighting(warnaGelap)],
  terang: [tampilanTerang, syntaxHighlighting(warnaTerang)],
};
