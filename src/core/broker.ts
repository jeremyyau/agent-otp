import {
  chainAttenuationSig,
  computeRootSig,
  decodeToken,
  encodeToken,
  generateNonce,
  hashIntent,
} from "./crypto.ts";
import type { AttenuationBlock, Caveat, LeaseRootPayload, LeaseTokenEnvelope } from "./types.ts";

export interface MintLeaseOptions {
  /** Tool name or trailing wildcard (e.g. "stripe.refund" or "fs.*"). */
  tool: string;
  /** Parameter boundary caveats. */
  caveats?: readonly Caveat[];
  /** Time-to-live in seconds (default: 30). */
  ttlSeconds?: number;
  /** Maximum uses before the lease burns (default: 1). */
  maxUses?: number;
  /** Optional human prompt/intent string; stored as SHA-256 hash. */
  intent?: string;
  /** Override current time (Unix epoch seconds) for testing. */
  now?: number;
}

/**
 * Mints a new one-time, capability-bound Agent-OTP lease token.
 */
export function mintLease(secret: string | Buffer, options: MintLeaseOptions): string {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const ttl = options.ttlSeconds ?? 30;
  const root: LeaseRootPayload = {
    v: 1,
    jti: generateNonce(),
    iat: now,
    exp: now + ttl,
    maxUses: options.maxUses ?? 1,
    tool: options.tool,
    caveats: options.caveats ?? [],
    ...(options.intent !== undefined ? { intentHash: hashIntent(options.intent) } : {}),
  };

  const sig = computeRootSig(secret, root).toString("hex");
  const envelope: LeaseTokenEnvelope = {
    root,
    attenuations: [],
    sig,
  };
  return encodeToken(envelope);
}

/**
 * Offline monotonic attenuation: narrows an existing lease without knowing rootSecret.
 * A subagent can restrict tool scope, shorten exp, or add stricter caveats,
 * but can never widen permissions or strip existing caveats.
 */
export function attenuateLease(token: string, block: AttenuationBlock): string {
  const envelope = decodeToken(token);
  if (!envelope) {
    throw new Error("Cannot attenuate malformed Agent-OTP token");
  }

  const prevSig = Buffer.from(envelope.sig, "hex");
  const nextSig = chainAttenuationSig(prevSig, block).toString("hex");

  const nextEnvelope: LeaseTokenEnvelope = {
    root: envelope.root,
    attenuations: [...envelope.attenuations, block],
    sig: nextSig,
  };
  return encodeToken(nextEnvelope);
}
