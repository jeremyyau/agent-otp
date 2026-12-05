export type CaveatOp =
  | "eq"
  | "neq"
  | "lte"
  | "lt"
  | "gte"
  | "gt"
  | "in"
  | "prefix";

export type CaveatValue = string | number | boolean | readonly (string | number | boolean)[];

export interface Caveat {
  /** Dot-separated argument path (e.g. "amount" or "user.id"). */
  field: string;
  op: CaveatOp;
  value: CaveatValue;
}

export interface AttenuationBlock {
  caveats?: readonly Caveat[];
  /** Optional tighter expiration (Unix epoch seconds). Effective exp is min(all). */
  exp?: number;
  /** Optional narrower tool pattern. Must also match alongside parent tool rules. */
  tool?: string;
}

export interface LeaseRootPayload {
  v: 1;
  /** Unique lease identifier (nonce). */
  jti: string;
  /** Issued-at timestamp (Unix epoch seconds). */
  iat: number;
  /** Expiration timestamp (Unix epoch seconds). */
  exp: number;
  /** Maximum number of allowed executions (default: 1). */
  maxUses: number;
  /** Allowed tool name or trailing-wildcard pattern (e.g. "stripe.refund" or "fs.*"). */
  tool: string;
  /** Parameter boundary caveats enforced by the Gatekeeper. */
  caveats: readonly Caveat[];
  /** Optional SHA-256 hash binding this lease to the original human intent. */
  intentHash?: string;
}

export interface LeaseTokenEnvelope {
  root: LeaseRootPayload;
  attenuations: readonly AttenuationBlock[];
  /** Hex-encoded chained HMAC-SHA256 signature. */
  sig: string;
}

export interface VerifyContext {
  tool: string;
  args: Record<string, unknown>;
  /** Optional intent hash from the current execution context. */
  intentHash?: string;
  /** Override current time (Unix epoch seconds) for deterministic testing. */
  now?: number;
}

export type VerifyErrorCode =
  | "MALFORMED_TOKEN"
  | "INVALID_SIGNATURE"
  | "EXPIRED"
  | "TOOL_MISMATCH"
  | "INTENT_MISMATCH"
  | "CAVEAT_VIOLATION"
  | "REPLAY_EXHAUSTED";

export type VerifyResult =
  | {
      ok: true;
      jti: string;
      remainingUses: number;
      root: LeaseRootPayload;
    }
  | {
      ok: false;
      code: VerifyErrorCode;
      reason: string;
    };

export interface NonceConsumeResult {
  allowed: boolean;
  remaining: number;
}

export interface NonceStore {
  consume(
    jti: string,
    maxUses: number,
    expSeconds: number,
    nowSeconds: number
  ): Promise<NonceConsumeResult> | NonceConsumeResult;
}
