import type { Caveat } from "./types.ts";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Safely resolves a dot-separated field path from an arguments object.
 */
export function resolveField(args: Record<string, unknown>, fieldPath: string): unknown {
  const parts = fieldPath.split(".");
  let current: unknown = args;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part) || current === null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/**
 * Matches a tool name against an exact name or trailing wildcard (e.g. "fs.*").
 */
export function matchToolPattern(pattern: string, actualTool: string): boolean {
  if (pattern === "*") {
    return true;
  }
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1); // keep trailing dot
    return actualTool.startsWith(prefix) && actualTool.length > prefix.length;
  }
  return pattern === actualTool;
}

/**
 * Evaluates a single caveat predicate against tool call arguments.
 */
export function evaluateCaveat(args: Record<string, unknown>, caveat: Caveat): boolean {
  const actual = resolveField(args, caveat.field);
  if (actual === undefined) {
    return false;
  }

  switch (caveat.op) {
    case "eq":
      return actual === caveat.value;
    case "neq":
      return actual !== caveat.value;
    case "lte":
      return typeof actual === "number" && typeof caveat.value === "number" && actual <= caveat.value;
    case "lt":
      return typeof actual === "number" && typeof caveat.value === "number" && actual < caveat.value;
    case "gte":
      return typeof actual === "number" && typeof caveat.value === "number" && actual >= caveat.value;
    case "gt":
      return typeof actual === "number" && typeof caveat.value === "number" && actual > caveat.value;
    case "in":
      return Array.isArray(caveat.value) && caveat.value.includes(actual as string | number | boolean);
    case "prefix":
      return (
        typeof actual === "string" &&
        typeof caveat.value === "string" &&
        actual.startsWith(caveat.value) &&
        !actual.includes("..")
      );
    default:
      return false;
  }
}
