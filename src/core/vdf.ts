/**
 * Minimal Valve KeyValues (VDF) parser for Steam library/appmanifest files.
 * Handles the common nested "key" { ... } and "key" "value" format.
 */
export type VdfValue = string | VdfObject;
export interface VdfObject {
  [key: string]: VdfValue;
}

export function parseVdf(input: string): VdfObject {
  const tokens = tokenize(input);
  let i = 0;

  function parseObject(): VdfObject {
    const obj: VdfObject = {};
    while (i < tokens.length) {
      const token = tokens[i];
      if (token === "}") {
        i++;
        return obj;
      }
      if (token === "{") {
        // Unexpected anonymous object; skip.
        i++;
        parseObject();
        continue;
      }
      const key = token;
      i++;
      if (i >= tokens.length) break;
      const next = tokens[i];
      if (next === "{") {
        i++;
        obj[key] = parseObject();
      } else if (next === "}") {
        // Malformed; treat as empty value.
        obj[key] = "";
        i++;
        return obj;
      } else {
        obj[key] = next;
        i++;
      }
    }
    return obj;
  }

  // Some VDF files have a single root key wrapping the object.
  const root = parseObject();
  return root;
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    if (ch === "/" && input[i + 1] === "/") {
      while (i < input.length && input[i] !== "\n") i++;
      continue;
    }
    if (ch === "{") {
      tokens.push("{");
      i++;
      continue;
    }
    if (ch === "}") {
      tokens.push("}");
      i++;
      continue;
    }
    if (ch === '"') {
      i++;
      let value = "";
      while (i < input.length) {
        const c = input[i];
        if (c === "\\") {
          const next = input[i + 1];
          if (next === '"' || next === "\\") {
            value += next;
            i += 2;
            continue;
          }
        }
        if (c === '"') {
          i++;
          break;
        }
        value += c;
        i++;
      }
      tokens.push(value);
      continue;
    }
    // Unquoted token (rare in modern VDF, but be tolerant).
    let value = "";
    while (i < input.length && !/[\s{}"]/g.test(input[i])) {
      value += input[i];
      i++;
    }
    if (value) tokens.push(value);
  }
  return tokens;
}

export function getString(obj: VdfValue | undefined, key: string): string | undefined {
  if (!obj || typeof obj === "string") return undefined;
  const value = obj[key];
  return typeof value === "string" ? value : undefined;
}

export function getObject(obj: VdfValue | undefined, key: string): VdfObject | undefined {
  if (!obj || typeof obj === "string") return undefined;
  const value = obj[key];
  return value && typeof value === "object" ? (value as VdfObject) : undefined;
}
