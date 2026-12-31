export interface FormulaVariables {
  correct: number;
  incorrect: number;
  skipped: number;
  partial: number;
  attempted: number;
  total: number;
  max_possible: number;
  wrong_after_grace?: number;
}

type Token =
  | { type: "num"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: string }
  | { type: "lparen" }
  | { type: "rparen" }
  | { type: "comma" };

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  min: (...args) => (args.length ? Math.min(...args) : 0),
  max: (...args) => (args.length ? Math.max(...args) : 0),
  abs: (x = 0) => Math.abs(x),
  round: (x = 0, decimals = 0) => {
    const f = 10 ** Math.max(0, Math.min(4, Math.floor(decimals)));
    return Math.round((x + Number.EPSILON) * f) / f;
  },
  floor: (x = 0) => Math.floor(x),
  ceil: (x = 0) => Math.ceil(x),
  clamp: (x = 0, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x)),
  if: (cond = 0, thenVal = 0, elseVal = 0) => (cond ? thenVal : elseVal),
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma" });
      i++;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (two === "<=" || two === ">=" || two === "==" || two === "!=") {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/^<>".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === "." && /\d/.test(input[i + 1] ?? ""))) {
      let numStr = "";
      while (i < input.length && /[\d.]/.test(input[i])) {
        numStr += input[i++];
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) {
        throw new Error(`Invalid number "${numStr}"`);
      }
      tokens.push({ type: "num", value });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = "";
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        id += input[i++];
      }
      tokens.push({ type: "ident", value: id.toLowerCase() });
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }
  return tokens;
}

export type FormulaEvalResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

/**
 * Safe zero-eval recursive-descent evaluator for custom section marking expressions.
 * Supports arithmetic, comparisons, variables, and helper functions (min, max, floor, ceil, round, abs, clamp, if).
 */
export function evaluateMarkingFormula(
  expression: string,
  vars: FormulaVariables
): FormulaEvalResult {
  const trimmed = expression.trim();
  if (!trimmed) return { ok: false, error: "Formula is empty." };

  const scope: Record<string, number> = {
    correct: vars.correct,
    incorrect: vars.incorrect,
    wrong: vars.incorrect,
    skipped: vars.skipped,
    unattempted: vars.skipped,
    partial: vars.partial,
    attempted: vars.attempted,
    total: vars.total,
    max_possible: vars.max_possible,
    wrong_after_grace: vars.wrong_after_grace ?? vars.incorrect,
  };

  let tokens: Token[];
  try {
    tokens = tokenize(trimmed);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid formula." };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseComparison(): number {
    let left = parseAdditive();
    while (
      peek()?.type === "op" &&
      ["<", "<=", ">", ">=", "==", "!="].includes((peek() as { type: "op"; value: string }).value)
    ) {
      const op = (consume() as { type: "op"; value: string }).value;
      const right = parseAdditive();
      if (op === "<") left = left < right ? 1 : 0;
      else if (op === "<=") left = left <= right ? 1 : 0;
      else if (op === ">") left = left > right ? 1 : 0;
      else if (op === ">=") left = left >= right ? 1 : 0;
      else if (op === "==") left = left === right ? 1 : 0;
      else left = left !== right ? 1 : 0;
    }
    return left;
  }

  function parseAdditive(): number {
    let left = parseMultiplicative();
    while (
      peek()?.type === "op" &&
      ((peek() as { type: "op"; value: string }).value === "+" ||
        (peek() as { type: "op"; value: string }).value === "-")
    ) {
      const op = (consume() as { type: "op"; value: string }).value;
      const right = parseMultiplicative();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseMultiplicative(): number {
    let left = parsePower();
    while (
      peek()?.type === "op" &&
      ((peek() as { type: "op"; value: string }).value === "*" ||
        (peek() as { type: "op"; value: string }).value === "/")
    ) {
      const op = (consume() as { type: "op"; value: string }).value;
      const right = parsePower();
      left = op === "*" ? left * right : right === 0 ? 0 : left / right;
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === "op" && (peek() as { type: "op"; value: string }).value === "^") {
      consume();
      const exp = parsePower();
      base = base ** exp;
    }
    return base;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok?.type === "op" && tok.value === "-") {
      consume();
      return -parseUnary();
    }
    if (tok?.type === "op" && tok.value === "+") {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of formula.");

    if (tok.type === "num") {
      consume();
      return tok.value;
    }

    if (tok.type === "lparen") {
      consume();
      const value = parseComparison();
      if (peek()?.type !== "rparen") throw new Error("Missing closing parenthesis ')'.");
      consume();
      return value;
    }

    if (tok.type === "ident") {
      consume();
      if (peek()?.type === "lparen") {
        const fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function "${tok.value}()".`);
        consume();
        const args: number[] = [];
        if (peek()?.type !== "rparen") {
          args.push(parseComparison());
          while (peek()?.type === "comma") {
            consume();
            args.push(parseComparison());
          }
        }
        if (peek()?.type !== "rparen") throw new Error(`Missing ')' after ${tok.value}(...).`);
        consume();
        return fn(...args);
      }
      if (tok.value in scope) {
        return scope[tok.value];
      }
      throw new Error(`Unknown variable "${tok.value}".`);
    }

    throw new Error("Could not parse formula expression.");
  }

  try {
    const raw = parseComparison();
    if (pos < tokens.length) {
      throw new Error("Unexpected trailing tokens in formula.");
    }
    if (!Number.isFinite(raw)) {
      throw new Error("Formula produced an invalid number.");
    }
    return { ok: true, value: Math.round((raw + Number.EPSILON) * 100) / 100 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid formula." };
  }
}

export const FORMULA_EXAMPLES = [
  {
    label: "Linear (+4 / −1)",
    formula: "correct * 4 - incorrect * 1",
    description: "Classic competitive negative marking.",
  },
  {
    label: "2 Grace Misses",
    formula: "correct * 2 - max(0, incorrect - 2) * 1",
    description: "First 2 mistakes carry zero penalty.",
  },
  {
    label: "Cluster Penalty",
    formula: "correct * 4 - floor(incorrect / 3) * 2",
    description: "Deducts 2 marks for every 3 wrong answers.",
  },
  {
    label: "Floored at Zero",
    formula: "max(0, correct * 3 - incorrect * 1.5)",
    description: "Section score never drops below 0.",
  },
  {
    label: "Completion Bonus",
    formula: "correct * 2 - incorrect * 0.5 + if(attempted == total, 1, 0)",
    description: "Adds +1 bonus if every question is attempted.",
  },
] as const;

export const FORMULA_VARIABLES_HELP = [
  "correct",
  "incorrect",
  "skipped",
  "partial",
  "attempted",
  "total",
  "max(a,b)",
  "floor(x)",
  "if(cond,a,b)",
] as const;
