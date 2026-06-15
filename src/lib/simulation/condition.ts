type Token =
  | { kind: "num"; value: number }
  | { kind: "ident"; value: string }
  | { kind: "op"; value: string };

const OPERATORS = [
  ">=",
  "<=",
  "==",
  "!=",
  "&&",
  "||",
  ">",
  "<",
  "+",
  "-",
  "*",
  "/",
  "(",
  ")",
  "!",
];

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t" || ch === "\n") {
      i++;
      continue;
    }
    if (ch === "[") {
      const end = input.indexOf("]", i);
      if (end === -1) throw new Error("Unterminated [reference]");
      tokens.push({ kind: "ident", value: input.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      tokens.push({ kind: "num", value: parseFloat(input.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < input.length && /[a-zA-Z0-9_-]/.test(input[j])) j++;
      tokens.push({ kind: "ident", value: input.slice(i, j) });
      i = j;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (OPERATORS.includes(two)) {
      tokens.push({ kind: "op", value: two });
      i += 2;
      continue;
    }
    if (OPERATORS.includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}"`);
  }
  return tokens;
}

class Parser {
  private pos = 0;
  constructor(
    private tokens: Token[],
    private vars: Record<string, number>,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private eat(value?: string): Token {
    const tok = this.tokens[this.pos];
    if (!tok) throw new Error("Unexpected end of expression");
    if (value && !(tok.kind === "op" && tok.value === value)) {
      throw new Error(`Expected "${value}"`);
    }
    this.pos++;
    return tok;
  }

  parse(): number {
    const result = this.parseOr();
    if (this.pos < this.tokens.length) {
      throw new Error("Unexpected trailing tokens");
    }
    return result;
  }

  private parseOr(): number {
    let left = this.parseAnd();
    while (this.isOp("||")) {
      this.eat();
      const right = this.parseAnd();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    return left;
  }

  private parseAnd(): number {
    let left = this.parseComparison();
    while (this.isOp("&&")) {
      this.eat();
      const right = this.parseComparison();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  }

  private parseComparison(): number {
    const left = this.parseAdd();
    const tok = this.peek();
    if (
      tok?.kind === "op" &&
      [">", "<", ">=", "<=", "==", "!="].includes(tok.value)
    ) {
      this.eat();
      const right = this.parseAdd();
      switch (tok.value) {
        case ">":
          return left > right ? 1 : 0;
        case "<":
          return left < right ? 1 : 0;
        case ">=":
          return left >= right ? 1 : 0;
        case "<=":
          return left <= right ? 1 : 0;
        case "==":
          return left === right ? 1 : 0;
        case "!=":
          return left !== right ? 1 : 0;
      }
    }
    return left;
  }

  private parseAdd(): number {
    let left = this.parseMul();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.eat().value;
      const right = this.parseMul();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  private parseMul(): number {
    let left = this.parseUnary();
    while (this.isOp("*") || this.isOp("/")) {
      const op = this.eat().value;
      const right = this.parseUnary();
      left = op === "*" ? left * right : right === 0 ? 0 : left / right;
    }
    return left;
  }

  private parseUnary(): number {
    if (this.isOp("-")) {
      this.eat();
      return -this.parseUnary();
    }
    if (this.isOp("!")) {
      this.eat();
      return this.parseUnary() === 0 ? 1 : 0;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const tok = this.peek();
    if (!tok) throw new Error("Unexpected end of expression");
    if (tok.kind === "num") {
      this.eat();
      return tok.value;
    }
    if (tok.kind === "ident") {
      this.eat();
      const key = tok.value.toLowerCase();
      if (key === "true") return 1;
      if (key === "false") return 0;
      if (key in this.vars) return this.vars[key];
      throw new Error(`Unknown reference "${tok.value}"`);
    }
    if (tok.kind === "op" && tok.value === "(") {
      this.eat("(");
      const value = this.parseOr();
      this.eat(")");
      return value;
    }
    throw new Error(`Unexpected token "${tok.value}"`);
  }

  private isOp(value: string): boolean {
    const tok = this.peek();
    return tok?.kind === "op" && tok.value === value;
  }
}

export function evaluateCondition(
  expression: string,
  vars: Record<string, number>,
): boolean {
  const trimmed = expression.trim();
  if (!trimmed) return true;
  try {
    const tokens = tokenize(trimmed);
    const result = new Parser(tokens, vars).parse();
    return result !== 0;
  } catch {
    return false;
  }
}

export function isValidCondition(
  expression: string,
  vars: Record<string, number>,
): { ok: true } | { ok: false; error: string } {
  const trimmed = expression.trim();
  if (!trimmed) return { ok: true };
  try {
    const tokens = tokenize(trimmed);
    new Parser(tokens, vars).parse();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid" };
  }
}
