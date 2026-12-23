import * as Blockly from "blockly/core";
import { BLOCK_MESSAGES, blockMeta, familyMeta, type BlockLang } from "./messages";
import { blocklyStyleColours, type PaletteId } from "../../../../packages/core/src/accessibility";
import { splitBeginnerBlocks, type UiMode } from "../simplify";

export const ALL_BLOCK_TYPES = blockMeta("en").map((b) => b.type);

const STYLE_COLOURS: Record<string, { primary: string; secondary: string; tertiary: string }> = {
  data: { primary: "#7fe0b0", secondary: "#a8efc9", tertiary: "#5fca96" },
  oop: { primary: "#7cc7ff", secondary: "#a4d8ff", tertiary: "#58aee8" },
  modules: { primary: "#b9a7ff", secondary: "#cfc1ff", tertiary: "#9782e8" },
  text: { primary: "#ffd36e", secondary: "#ffe29a", tertiary: "#e9b94a" },
  flow: { primary: "#ffb37c", secondary: "#ffc79c", tertiary: "#e7955a" },
  io: { primary: "#ff9fc7", secondary: "#ffb9d6", tertiary: "#e37da9" },
  raw: { primary: "#c9ced8", secondary: "#dde0e7", tertiary: "#aab1bf" },
  definitions: { primary: "#7cc7ff", secondary: "#a4d8ff", tertiary: "#58aee8" },
  advanced: { primary: "#b6b2ff", secondary: "#cbc8ff", tertiary: "#9691ef" },
  testing: { primary: "#b9a7ff", secondary: "#cfc1ff", tertiary: "#9782e8" },
  structure: { primary: "#b9a7ff", secondary: "#cfc1ff", tertiary: "#9782e8" },
  packs: { primary: "#ffb37c", secondary: "#ffc79c", tertiary: "#e7955a" },
};

export function definePythoniaBlocks(lang: BlockLang): void {
  const M = BLOCK_MESSAGES[lang];
  // Allow re-defining with a new language when the editor remounts.
  for (const type of ALL_BLOCK_TYPES) delete (Blockly.Blocks as any)[type];

  const exec = (_name: string) => (value: unknown) => {
    const v = String(value ?? "").trim();
    return /^[\p{L}_][\p{L}\p{N}\p{Mn}\p{Mc}_]*$/u.test(v) ? v : null;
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
      type: "py_walrus",
      message0: M.walrus,
      args0: [
        { type: "field_input", name: "NAME", text: "n" },
        { type: "input_value", name: "VALUE" },
      ],
      output: null,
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
      type: "py_augassign",
      message0: M.augAssign,
      args0: [
        { type: "field_input", name: "VAR", text: "score" },
        {
          type: "field_dropdown",
          name: "OP",
          options: [["+=", "+="], ["-=", "-="], ["*=", "*="], ["/=", "/="], ["//=", "//="], ["%=", "%="], ["**=", "**="]],
        },
        { type: "input_value", name: "VALUE" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_list_get",
      message0: M.listGet,
      args0: [
        { type: "input_value", name: "INDEX", check: "Number" },
        { type: "input_value", name: "LIST", check: ["List", "String"] },
      ],
      output: null,
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_list_append",
      message0: M.listAppend,
      args0: [
        { type: "input_value", name: "ITEM" },
        { type: "input_value", name: "LIST", check: "List" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "data",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_fstring",
      message0: M.fstring,
      args0: [
        { type: "field_input", name: "BEFORE", text: "Hello, " },
        { type: "input_value", name: "VALUE" },
        { type: "field_input", name: "FORMAT", text: "" },
        { type: "field_input", name: "AFTER", text: "!" },
      ],
      output: "String",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_join",
      message0: M.join,
      args0: [
        { type: "input_value", name: "A", check: "String" },
        { type: "input_value", name: "B", check: "String" },
      ],
      output: "String",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_len",
      message0: M.len,
      args0: [{ type: "input_value", name: "VALUE", check: ["String", "List"] }],
      output: "Number",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_to_str",
      message0: M.toStr,
      args0: [{ type: "input_value", name: "VALUE" }],
      output: "String",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_to_num",
      message0: M.toNum,
      args0: [
        { type: "input_value", name: "VALUE" },
        {
          type: "field_dropdown",
          name: "OP",
          options: [[M.wholeNumber, "int"], [M.decimalNumber, "float"]],
        },
      ],
      output: "Number",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_not",
      message0: M.not,
      args0: [{ type: "input_value", name: "VALUE", check: "Boolean" }],
      output: "Boolean",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_boolop",
      message0: M.boolop,
      args0: [
        { type: "input_value", name: "A", check: "Boolean" },
        { type: "field_dropdown", name: "OP", options: [["and", "and"], ["or", "or"]] },
        { type: "input_value", name: "B", check: "Boolean" },
      ],
      output: "Boolean",
      style: "text",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_ifelse",
      message0: M.if,
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: M.ifBody,
      args1: [{ type: "input_statement", name: "DO" }],
      message2: M.ifElse,
      args2: [{ type: "input_statement", name: "ELSE" }],
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_break",
      message0: M.break,
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_continue",
      message0: M.continue,
      previousStatement: null,
      nextStatement: null,
      style: "flow",
      tooltip: "",
    },
    {
      type: "py_class",
      message0: M.classMsg,
      args0: [
        { type: "field_input", name: "NAME", text: "MyClass" },
        { type: "field_input", name: "BASES", text: "" },
      ],
      message1: M.classKeywords,
      args1: [{ type: "field_input", name: "KEYWORDS", text: "" }],
      message2: M.classBody,
      args2: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      tooltip: "",
    },
    {
      type: "py_dataclass",
      message0: M.dataclassMsg,
      args0: [
        { type: "field_input", name: "OPTIONS", text: "" },
        { type: "field_input", name: "NAME", text: "Point" },
      ],
      message1: M.dataclassBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      tooltip: "",
    },
    {
      type: "py_enum",
      message0: M.enumMsg,
      args0: [{ type: "field_input", name: "NAME", text: "Color" }],
      message1: M.enumBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      tooltip: "",
    },
    {
      type: "py_method",
      message0: M.methodMsg,
      args0: [
        { type: "field_input", name: "NAME", text: "greet" },
        { type: "field_input", name: "PARAMS", text: "self" },
        { type: "field_input", name: "RETURNS", text: "" },
      ],
      message1: M.methodDec,
      args1: [{ type: "field_input", name: "DECORATOR", text: "" }],
      message2: M.methodBody,
      args2: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      tooltip: "",
    },
    {
      type: "py_field",
      message0: M.fieldMsg,
      args0: [
        { type: "field_input", name: "NAME", text: "x" },
        { type: "field_input", name: "TYPE", text: M.fieldTypeDefault },
        { type: "input_value", name: "VALUE" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_attr",
      message0: M.attrMsg,
      args0: [
        { type: "field_input", name: "ATTR", text: "name" },
        { type: "input_value", name: "VALUE" },
      ],
      output: null,
      style: "oop",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_set_attr",
      message0: M.setAttrMsg,
      args0: [
        { type: "field_input", name: "ATTR", text: "name" },
        { type: "input_value", name: "OBJ" },
        { type: "input_value", name: "VALUE" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_call",
      message0: M.callMsg,
      args0: [
        { type: "input_value", name: "FUNC" },
        { type: "input_value", name: "ARG" },
      ],
      output: null,
      style: "oop",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_exprstmt",
      message0: M.exprStmtMsg,
      args0: [{ type: "input_value", name: "VALUE" }],
      previousStatement: null,
      nextStatement: null,
      style: "oop",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_async_method",
      message0: M.asyncDef,
      args0: [
        { type: "field_input", name: "NAME", text: "main" },
        { type: "field_input", name: "PARAMS", text: "" },
        { type: "field_input", name: "RETURNS", text: "" },
      ],
      message1: M.asyncBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_await",
      message0: M.awaitMsg,
      args0: [{ type: "input_value", name: "VALUE" }],
      output: null,
      style: "advanced",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_async_for",
      message0: M.asyncFor,
      args0: [
        { type: "field_input", name: "VAR", text: "item" },
        { type: "input_value", name: "LIST" },
      ],
      message1: M.asyncForBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_listcomp",
      message0: M.compList,
      args0: [
        { type: "input_value", name: "ELT" },
        { type: "field_input", name: "VAR", text: "n" },
        { type: "input_value", name: "ITER" },
      ],
      message1: M.compWhere,
      args1: [{ type: "input_value", name: "IF", check: "Boolean" }],
      output: "List",
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_setcomp",
      message0: M.compSet,
      args0: [
        { type: "input_value", name: "ELT" },
        { type: "field_input", name: "VAR", text: "n" },
        { type: "input_value", name: "ITER" },
      ],
      message1: M.compWhere,
      args1: [{ type: "input_value", name: "IF", check: "Boolean" }],
      output: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_genexp",
      message0: M.compGen,
      args0: [
        { type: "input_value", name: "ELT" },
        { type: "field_input", name: "VAR", text: "n" },
        { type: "input_value", name: "ITER" },
      ],
      message1: M.compWhere,
      args1: [{ type: "input_value", name: "IF", check: "Boolean" }],
      output: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_dictcomp",
      message0: M.compDict,
      args0: [
        { type: "input_value", name: "KEY" },
        { type: "input_value", name: "VALUE" },
        { type: "field_input", name: "VAR", text: "n" },
        { type: "input_value", name: "ITER" },
      ],
      message1: M.compWhere,
      args1: [{ type: "input_value", name: "IF", check: "Boolean" }],
      output: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_yield_stmt",
      message0: M.yieldMsg,
      args0: [{ type: "input_value", name: "VALUE" }],
      previousStatement: null,
      nextStatement: null,
      style: "advanced",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_yield_from",
      message0: M.yieldFromMsg,
      args0: [{ type: "input_value", name: "VALUE" }],
      previousStatement: null,
      nextStatement: null,
      style: "advanced",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_with",
      message0: M.withMsg,
      args0: [
        { type: "input_value", name: "CONTEXT" },
        { type: "field_input", name: "ASNAME", text: "" },
      ],
      message1: M.withBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "advanced",
      tooltip: "",
    },
    {
      type: "py_assert",
      message0: M.assertMsg,
      args0: [
        { type: "input_value", name: "TEST", check: "Boolean" },
        { type: "input_value", name: "MSG" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "testing",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_test",
      message0: M.testMsg,
      args0: [{ type: "field_input", name: "NAME", text: "case" }],
      message1: M.testBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "testing",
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
    // ---------- Stage 23 real-world packs ----------
    {
      type: "py_env_get",
      message0: M.envGet,
      args0: [{ type: "field_input", name: "NAME", text: "OPENAI_API_KEY" }],
      output: "String",
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_web_app",
      message0: M.webApp,
      args0: [
        { type: "field_dropdown", name: "FRAMEWORK", options: [["FastAPI", "fastapi"], ["Flask", "flask"]] },
        { type: "field_input", name: "NAME", text: "app" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_web_route",
      message0: M.webRoute,
      args0: [
        { type: "field_dropdown", name: "FRAMEWORK", options: [["FastAPI", "fastapi"], ["Flask", "flask"]] },
        { type: "field_dropdown", name: "METHOD", options: [["GET", "GET"], ["POST", "POST"], ["PUT", "PUT"], ["DELETE", "DELETE"]] },
        { type: "field_input", name: "PATH", text: "/hello" },
        { type: "field_input", name: "NAME", text: "hello" },
      ],
      message1: M.webRouteBody,
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      tooltip: "",
    },
    {
      type: "py_pd_csv",
      message0: M.pdCsv,
      args0: [
        { type: "field_input", name: "PATH", text: "sales.csv" },
        { type: "field_input", name: "NAME", text: "df" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_pd_head",
      message0: M.pdHead,
      args0: [{ type: "field_input", name: "NAME", text: "df" }],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_plot",
      message0: M.plotLine,
      args0: [
        { type: "field_input", name: "X", text: "x" },
        { type: "field_input", name: "Y", text: "y" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_plot_show",
      message0: M.plotShow,
      args0: [],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      tooltip: "",
    },
    {
      type: "py_bot_token",
      message0: M.botToken,
      args0: [
        { type: "field_input", name: "NAME", text: "token" },
        { type: "field_input", name: "ENV", text: "TELEGRAM_BOT_TOKEN" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_bot_send",
      message0: M.botSend,
      args0: [
        { type: "field_dropdown", name: "PLATFORM", options: [["Telegram", "telegram"], ["Discord", "discord"]] },
        { type: "input_value", name: "TEXT", check: "String" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_game_init",
      message0: M.gameInit,
      args0: [],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      tooltip: "",
    },
    {
      type: "py_game_window",
      message0: M.gameWindow,
      args0: [
        { type: "field_input", name: "WIDTH", text: "640" },
        { type: "field_input", name: "HEIGHT", text: "480" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_game_draw_rect",
      message0: M.gameDrawRect,
      args0: [
        { type: "field_input", name: "X", text: "100" },
        { type: "field_input", name: "Y", text: "100" },
        { type: "field_input", name: "WIDTH", text: "80" },
        { type: "field_input", name: "HEIGHT", text: "60" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_game_flip",
      message0: M.gameFlip,
      args0: [],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      tooltip: "",
    },
    {
      type: "py_game_quit",
      message0: M.gameQuit,
      args0: [],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      tooltip: "",
    },
    {
      type: "py_http_get",
      message0: M.httpGet,
      args0: [
        { type: "field_input", name: "URL", text: "https://example.com" },
        { type: "field_input", name: "NAME", text: "response" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_file_read",
      message0: M.fileRead,
      args0: [
        { type: "field_input", name: "PATH", text: "notes.txt" },
        { type: "field_input", name: "NAME", text: "notes" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_file_write",
      message0: M.fileWrite,
      args0: [
        { type: "field_input", name: "PATH", text: "output.txt" },
        { type: "input_value", name: "TEXT", check: "String" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_ai_client",
      message0: M.aiClient,
      args0: [
        { type: "field_input", name: "NAME", text: "client" },
        { type: "field_input", name: "KEY_ENV", text: "OPENAI_API_KEY" },
        { type: "field_input", name: "BASE_ENV", text: "OPENAI_BASE_URL" },
      ],
      previousStatement: null,
      nextStatement: null,
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
    {
      type: "py_ai_ask",
      message0: M.aiAsk,
      args0: [
        { type: "field_input", name: "CLIENT", text: "client" },
        { type: "input_value", name: "PROMPT", check: "String" },
      ],
      output: "String",
      style: "packs",
      inputsInline: true,
      tooltip: "",
    },
  ];

  Blockly.defineBlocksWithJsonArray(json);

  // Field validators live after definition so Blockly can attach them.
  for (const [type, fieldName] of [
    ["py_assign", "NAME"], ["py_var", "NAME"], ["py_walrus", "NAME"], ["py_augassign", "VAR"], ["py_for", "VAR"],
    ["py_class", "NAME"], ["py_dataclass", "NAME"], ["py_enum", "NAME"], ["py_method", "NAME"],
    ["py_field", "NAME"], ["py_attr", "ATTR"], ["py_set_attr", "ATTR"],
    ["py_async_method", "NAME"], ["py_async_for", "VAR"], ["py_listcomp", "VAR"],
    ["py_setcomp", "VAR"], ["py_genexp", "VAR"], ["py_dictcomp", "VAR"],
    ["py_test", "NAME"],
  ] as Array<[string, string]>) {
    const def = (Blockly.Blocks as any)[type];
    if (!def) continue;
    const origInit = def.init;
    def.init = function (this: any) {
      origInit.call(this);
      this.getField(fieldName)?.setValidator((v: string) => exec(fieldName)(v) ?? this.getField(fieldName)?.getValue() ?? "x");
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

export function buildTheme(palette: PaletteId = "standard") {
  const blockStyles: Record<string, any> = {};
  const paletteStyles = blocklyStyleColours(palette);
  for (const [key, base] of Object.entries(STYLE_COLOURS)) {
    const c = palette === "standard" ? base : (paletteStyles[key] ?? base);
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

export function buildToolbox(lang: BlockLang, mode: UiMode = "advanced") {
  const families = familyMeta(lang);
  const metas = blockMeta(lang);
  const colourFor = (id: string) => families.find((f) => f.id === id)?.colour ?? "#c9ced8";
  const allTypes = metas.map((m) => m.type);
  if (mode === "beginner") {
    const { beginner, more } = splitBeginnerBlocks(allTypes);
    const beginnerSet = new Set(beginner);
    const moreSet = new Set(more);
    const main = families
      .map((fam) => ({
        kind: "category",
        name: fam.name,
        colour: colourFor(fam.id),
        contents: metas
          .filter((m) => m.family === fam.id && beginnerSet.has(m.type))
          .map((m) => ({ kind: "block", type: m.type, tooltip: m.desc })),
      }))
      .filter((cat) => cat.contents.length > 0);
    const moreCat = {
      kind: "category",
      name: lang === "fa" ? "بلوک‌های بیشتر" : "More blocks",
      colour: "#b6b2ff",
      contents: metas
        .filter((m) => moreSet.has(m.type))
        .map((m) => ({ kind: "block", type: m.type, tooltip: m.desc })),
    };
    return { kind: "categoryToolbox", contents: [...main, moreCat] };
  }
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
