import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { AttenuationBlock, LeaseRootPayload, LeaseTokenEnvelope } from "./types.ts";

const TOKEN_PREFIX = "aotp1.";

/**
 * Deterministic JSON serialization with sorted keys so HMAC inputs remain canonical.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`);
  return `{${entries.join(",")}}`;
}

export function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

export function computeRootSig(secret: string | Buffer, root: LeaseRootPayload): Buffer {
  return hmacSha256(secret, `root:${canonicalJson(root)}`);
}

export function chainAttenuationSig(prevSig: Buffer, block: AttenuationBlock): Buffer {
  return hmacSha256(prevSig, `att:${canonicalJson(block)}`);
}

export function verifyTokenSig(secret: string | Buffer, envelope: LeaseTokenEnvelope): boolean {
  if (!/^[0-9a-f]{64}$/i.test(envelope.sig)) {
    return false;
  }
  let expected = computeRootSig(secret, envelope.root);
  for (const block of envelope.attenuations) {
    expected = chainAttenuationSig(expected, block);
  }
  const actual = Buffer.from(envelope.sig, "hex");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}

export function hashIntent(intent: string): string {
  return createHash("sha256").update(intent, "utf8").digest("hex");
}

export function encodeToken(envelope: LeaseTokenEnvelope): string {
  const json = canonicalJson(envelope);
  const b64 = Buffer.from(json, "utf8").toString("base64url");
  return `${TOKEN_PREFIX}${b64}`;
}

export function decodeToken(token: string): LeaseTokenEnvelope | null {
  if (typeof token !== "string" || !token.startsWith(TOKEN_PREFIX)) {
    return null;
  }
  try {
    const raw = Buffer.from(token.slice(TOKEN_PREFIX.length), "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<LeaseTokenEnvelope>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.root ||
      parsed.root.v !== 1 ||
      typeof parsed.root.jti !== "string" ||
      typeof parsed.root.exp !== "number" ||
      typeof parsed.root.maxUses !== "number" ||
      typeof parsed.root.tool !== "string" ||
      !Array.isArray(parsed.root.caveats) ||
      !Array.isArray(parsed.attenuations) ||
      typeof parsed.sig !== "string"
    ) {
      return null;
    }
    return parsed as LeaseTokenEnvelope;
  } catch {
    return null;
  }
}
