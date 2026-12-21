import * as Blockly from "blockly/core";
import { BLOCK_MESSAGES, blockMeta, familyMeta, type BlockLang } from "./messages";

export const ALL_BLOCK_TYPES = blockMeta("en").map((b) => b.type);

const STYLE_COLOURS: Record<string, { primary: string; secondary: string; tertiary: string }> = {
  data: { primary: "#7fe0b0", secondary: "#a8efc9", tertiary: "#5fca96" },
  modules: { primary: "#b9a7ff", secondary: "#cfc1ff", tertiary: "#9782e8" },
  text: { primary: "#ffd36e", secondary: "#ffe29a", tertiary: "#e9b94a" },
  flow: { primary: "#ffb37c", secondary: "#ffc79c", tertiary: "#e7955a" },
  io: { primary: "#ff9fc7", secondary: "#ffb9d6", tertiary: "#e37da9" },
  raw: { primary: "#c9ced8", secondary: "#dde0e7", tertiary: "#aab1bf" },
  definitions: { primary: "#7cc7ff", secondary: "#a4d8ff", tertiary: "#58aee8" },
  advanced: { primary: "#b6b2ff", secondary: "#cbc8ff", tertiary: "#9691ef" },
  structure: { primary: "#b9a7ff", secondary: "#cfc1ff", tertiary: "#9782e8" },
};

export function definePythoniaBlocks(lang: BlockLang): void {
  const M = BLOCK_MESSAGES[lang];
  // Allow re-defining with a new language when the editor remounts.
  for (const type of ALL_BLOCK_TYPES) delete (Blockly.Blocks as any)[type];

  const exec = (name: string) => (value: unknown) => {
    const v = String(value ?? "").trim();
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(v) ? v : null;
  };
  const numberVal = (value: unknown) => {
    const v = String(value ?? "").trim();
    return /^-?\d+(\.\d+)?$/.test(v) ? v : null;
  };

  const json: any[] = [
    {
      type: "py_print",
      message0: M.print,
      args0: [{ type: "input_value", name: "VALUE" }],
      previousStatement: null,
      nextStatement: null,
      style: "io",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_input",
      message0: M.input,
      args0: [{ type: "field_input", name: "PROMPT", text: "" }],
      output: "String",
      style: "io",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_assign",
      message0: M.assign,
      args0: [
        { type: "field_input", name: "NAME", text: "x" },
        { type: "input_value", name: "VALUE" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_var",
      message0: M.var,
      args0: [{ type: "field_input", name: "NAME", text: "x" }],
      output: null,
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_text",
      message0: M.text,
      args0: [{ type: "field_input", name: "TEXT", text: "Hello" }],
      output: "String",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_number",
      message0: M.number,
      args0: [{ type: "field_input", name: "NUM", text: "0" }],
      output: "Number",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_bool",
      message0: M.bool,
      args0: [{
        type: "field_dropdown",
        name: "VAL",
        options: [["true", "TRUE"], ["false", "FALSE"]],
      }],
      output: "Boolean",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_math",
      message0: M.math,
      args0: [
        { type: "input_value", name: "A", check: "Number" },
        {
          type: "field_dropdown",
          name: "OP",
          options: [["+", "+"], ["-", "-"], ["*", "*"], ["/", "/"], ["//", "//"], ["%", "%"], ["**", "**"]],
        },
        { type: "input_value", name: "B", check: "Number" },
      ],
      output: "Number",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_compare",
      message0: M.compare,
      args0: [
        { type: "input_value", name: "A", check: ["Number", "String"] },
        {
          type: "field_dropdown",
          name: "OP",
          options: [["=", "=="], ["≠", "!="], ["<", "<"], [">", ">"], ["≤", "<="], ["≥", ">="]],
        },
        { type: "input_value", name: "B", check: ["Number", "String"] },
      ],
      output: "Boolean",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_list",
      message0: M.list,
      args0: [{ type: "field_input", name: "ITEMS", text: "1, 2, 3" }],
      output: "List",
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_if",
      message0: M.if,
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: M.ifBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_for",
      message0: M.for,
      args0: [
        { type: "field_input", name: "VAR", text: "item" },
        { type: "input_value", name: "LIST", check: "List" },
      ],
      message1: M.forBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_while",
      message0: M.while,
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: M.whileBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_return",
      message0: M.return,
      args0: [{ type: "input_value", name: "VALUE" }],
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_raw",
      message0: M.raw,
      args0: [{ type: "field_input", name: "CODE", text: "pass" }],
      previousStatement: null,
      nextStatement: null,
      style: "raw",
      tooltip: "",
    },
    {
      type: "py_raw_expr",
      message0: M.rawExpr,
      args0: [{ type: "field_input", name: "CODE", text: "None" }],
      output: null,
      style: "raw",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_import",
      message0: M.importMod,
      args0: [{ type: "field_input", name: "MODULE", text: "module" }],
      previousStatement: null,
      nextStatement: null,
      style: "modules",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_from_import",
      message0: M.fromImport,
      args0: [
        { type: "field_input", name: "MODULE", text: "module" },
        { type: "field_input", name: "NAMES", text: "name" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "modules",
      inputsInline: true,
      tooltip: "",
    },
  ];

  Blockly.defineBlocksWithJsonArray(json);

  // Field validators live after definition so Blockly can attach them.
  for (const type of ["py_assign", "py_var"]) {
    const def = (Blockly.Blocks as any)[type];
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      this.getField("NAME")?.setValidator((v: string) => exec("NAME")(v) ?? this.getField("NAME")?.getValue() ?? "x");
    };
  }
  for (const type of ["py_text"]) {
    const def = (Blockly.Blocks as any)[type];
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      // Strings are always valid; keep empty allowed.
    };
  }
  for (const type of ["py_number"]) {
    const def = (Blockly.Blocks as any)[type];
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      this.getField("NUM")?.setValidator((v: string) => numberVal(v) ?? this.getField("NUM")?.getValue() ?? "0");
    };
  }
  for (const type of ["py_for"]) {
    const def = (Blockly.Blocks as any)[type];
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      this.getField("VAR")?.setValidator((v: string) => exec("VAR")(v) ?? this.getField("VAR")?.getValue() ?? "item");
    };
  }
  for (const type of ["py_list"]) {
    const def = (Blockly.Blocks as any)[type];
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      this.getField("ITEMS")?.setValidator((v: string) => (/^\s*-?\d+(\.\d+)?(\s*,\s*-?\d+(\.\d+)?)*\s*,?\s*$/.test(v) ? v : this.getField("ITEMS")?.getValue() ?? "0"));
    };
  }
}

let themeCounter = 0;

export function buildTheme() {
  const blockStyles: Record<string, any> = {};
  for (const [key, c] of Object.entries(STYLE_COLOURS)) {
    blockStyles[key] = {
      colourPrimary: c.primary,
      colourSecondary: c.secondary,
      colourTertiary: c.tertiary,
      colourQuaternary: c.primary,
      colourTertiaryText: "#2d2438",
    };
  }
  return Blockly.Theme.defineTheme(`pythonia-${++themeCounter}`, {
    name: `pythonia-${themeCounter}`,
    base: Blockly.Themes.Zelos,
    blockStyles,
    fontStyle: { family: "Vazirmatn, Segoe UI, Tahoma, sans-serif", weight: "700", size: 12 },
    startHats: true,
  });
}

export function buildToolbox(lang: BlockLang) {
  const families = familyMeta(lang);
  const metas = blockMeta(lang);
  const colourFor = (id: string) => families.find((f) => f.id === id)?.colour ?? "#c9ced8";
  return {
    kind: "categoryToolbox",
    contents: families.map((fam) => ({
      kind: "category",
      name: fam.name,
      colour: colourFor(fam.id),
      contents: metas
        .filter((m) => m.family === fam.id)
        .map((m) => ({ kind: "block", type: m.type, tooltip: m.desc })),
    })),
  };
}
