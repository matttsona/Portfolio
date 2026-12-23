// The code shown is the code that runs: a region is cut out of the demo's own source at build time, and its
// default values become inputs. Pure: no DOM (CodePanel.astro renders it, panel.ts brings it to life).

/** The lines between `// #region name` and the next `// #endregion`, moved to the margin. */
export function region(source: string, name: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const isStart = (line: string) => /^\s*\/\/\s*#region\s+(.+?)\s*$/.exec(line)?.[1] === name;
  const start = lines.findIndex(isStart);
  if (start < 0) throw new Error(`Code panel: no "// #region ${name}" in the source`);
  if (lines.findLastIndex(isStart) !== start) throw new Error(`Code panel: region "${name}" is there twice`);
  const length = lines.slice(start).findIndex((line) => /^\s*\/\/\s*#endregion\b/.test(line));
  if (length < 0) throw new Error(`Code panel: region "${name}" has no "// #endregion"`);
  const body = lines.slice(start + 1, start + length);
  const margin = Math.min(...body.filter((line) => line.trim()).map((line) => line.search(/\S/)));
  return body.map((line) => line.slice(margin)).join("\n").trim();
}

export interface CodeToken {
  text: string;
  kind: "plain" | "word" | "comment" | "string";
  /** This text is the value of a named parameter: the reader can change it. */
  param?: string;
  /** That value is a list. */
  list?: boolean;
  /** This name is a symbol of the formula. */
  symbol?: string;
}

export interface CodeOptions {
  /** Names whose default value (`name = 3`, `name = [1, 2]`) the reader can change. */
  params?: string[];
  /** Name in the code → symbol in the formula. */
  symbols?: Record<string, string>;
}

const WORDS = new Set("as async await break class const continue do else export for from function if import in let new null of return switch throw true false type undefined while yield".split(" "));
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|([A-Za-z_$][\w$]*)|\s+|\d[\w.]*|[^]/g;
const NUMBER = String.raw`-?\d+(?:\.\d+)?`;

/** A sentence with `code` in it, in pieces. */
export function inlineCode(text: string): { text: string; code: boolean }[] {
  return text.split("`").map((piece, i) => ({ text: piece, code: i % 2 === 1 })).filter((piece) => piece.text);
}

/** The code in pieces: put together, they are the code again. Stops if a name asked for is not there. */
export function codeTokens(code: string, { params = [], symbols = {} }: CodeOptions = {}): CodeToken[] {
  const tokens: CodeToken[] = [];
  // Same length, with nothing in the comments and the strings: names are looked for here.
  const bare = code.replace(TOKEN, (text, comment, string) => (comment ?? string ? " ".repeat(text.length) : text));
  const inputs = params.map((param) => {
    const values = [...bare.matchAll(new RegExp(String.raw`(?<![\w$.])${param}(?:\s*:[^=,;)]+)?\s*=\s*(?:\[\s*(${NUMBER}(?:\s*,\s*${NUMBER})*)\s*,?\s*\]|(${NUMBER})(?![\w.]))`, "dg"))];
    if (values.length > 1) throw new Error(`Code panel: "${param}" is given a value ${values.length} times in the code: which one can the reader change?`);
    const [value] = values;
    const at = value?.indices?.[1] ?? value?.indices?.[2];
    if (!at) throw new Error(`Code panel: "${param}" has no number, or list of numbers, as its value in the code`);
    return { param, start: at[0], end: at[1], list: value?.[1] !== undefined };
  });
  const found = new Set<string>();
  let skip = 0;
  for (const match of code.matchAll(TOKEN)) {
    const [text, comment, string, word] = match;
    if (match.index < skip) continue;
    // (A sign belongs to its number: the value may begin on it.)
    const input = inputs.find(({ start }) => start === match.index);
    if (input) {
      skip = input.end;
      tokens.push({ text: code.slice(input.start, input.end), kind: "plain", param: input.param, list: input.list });
      continue;
    }
    const symbol = word && Object.hasOwn(symbols, word) ? symbols[word] : undefined;
    if (symbol) found.add(word);
    const kind = comment ? "comment" : string ? "string" : word && WORDS.has(word) ? "word" : "plain";
    const last = tokens.at(-1);
    if (last?.kind === "plain" && kind === "plain" && !last.param && !last.symbol && !symbol) last.text += text;
    else tokens.push(symbol ? { text, kind, symbol } : { text, kind });
  }
  const missing = Object.keys(symbols).find((name) => !found.has(name));
  if (missing) throw new Error(`Code panel: "${missing}" is not in the code`);
  return tokens;
}
