import { evaluateCaveat, matchToolPattern } from "./caveats.ts";
import { decodeToken, verifyTokenSig } from "./crypto.ts";
import type { NonceConsumeResult, NonceStore, VerifyContext, VerifyResult } from "./types.ts";

interface NonceEntry {
  uses: number;
  exp: number;
}

/**
 * Default in-memory NonceStore with lazy expiration cleanup.
 */
export class MemoryNonceStore implements NonceStore {
  private readonly entries = new Map<string, NonceEntry>();

  consume(
    jti: string,
    maxUses: number,
    expSeconds: number,
    nowSeconds: number
  ): NonceConsumeResult {
    this.pruneExpired(nowSeconds);

    const existing = this.entries.get(jti);
    const currentUses = existing ? existing.uses : 0;
    if (currentUses >= maxUses) {
      return { allowed: false, remaining: 0 };
    }

    const nextUses = currentUses + 1;
    this.entries.set(jti, { uses: nextUses, exp: expSeconds });
    return { allowed: true, remaining: Math.max(0, maxUses - nextUses) };
  }

  private pruneExpired(nowSeconds: number): void {
    for (const [key, entry] of this.entries.entries()) {
      if (entry.exp <= nowSeconds) {
        this.entries.delete(key);
      }
    }
  }
}

export interface GatekeeperOptions {
  secret: string | Buffer;
  nonceStore?: NonceStore;
}

/**
 * Stateless cryptographic verifier + one-time Nonce burner for Agent-OTP leases.
 */
export class AgentOtpGatekeeper {
  private readonly secret: string | Buffer;
  private readonly nonceStore: NonceStore;

  constructor(options: GatekeeperOptions) {
    this.secret = options.secret;
    this.nonceStore = options.nonceStore ?? new MemoryNonceStore();
  }

  async verifyAndBurn(token: string, ctx: VerifyContext): Promise<VerifyResult> {
    const envelope = decodeToken(token);
    if (!envelope) {
      return { ok: false, code: "MALFORMED_TOKEN", reason: "Token is malformed or unsupported" };
    }

    if (!verifyTokenSig(this.secret, envelope)) {
      return {
        ok: false,
        code: "INVALID_SIGNATURE",
        reason: "Cryptographic signature chain verification failed",
      };
    }

    const now = ctx.now ?? Math.floor(Date.now() / 1000);
    let effectiveExp = envelope.root.exp;
    for (const att of envelope.attenuations) {
      if (att.exp !== undefined && att.exp < effectiveExp) {
        effectiveExp = att.exp;
      }
    }

    if (now >= effectiveExp) {
      return { ok: false, code: "EXPIRED", reason: "Agent-OTP lease has expired" };
    }

    if (envelope.root.intentHash && envelope.root.intentHash !== ctx.intentHash) {
      return {
        ok: false,
        code: "INTENT_MISMATCH",
        reason: "Execution intent hash does not match human-authorized intent",
      };
    }

    if (!matchToolPattern(envelope.root.tool, ctx.tool)) {
      return {
        ok: false,
        code: "TOOL_MISMATCH",
        reason: `Tool "${ctx.tool}" is not permitted by root lease "${envelope.root.tool}"`,
      };
    }

    for (const att of envelope.attenuations) {
      if (att.tool !== undefined && !matchToolPattern(att.tool, ctx.tool)) {
        return {
          ok: false,
          code: "TOOL_MISMATCH",
          reason: `Tool "${ctx.tool}" is not permitted by attenuated rule "${att.tool}"`,
        };
      }
    }

    const allCaveats = [
      ...envelope.root.caveats,
      ...envelope.attenuations.flatMap((att) => att.caveats ?? []),
    ];

    for (const caveat of allCaveats) {
      if (!evaluateCaveat(ctx.args, caveat)) {
        return {
          ok: false,
          code: "CAVEAT_VIOLATION",
          reason: `Argument "${caveat.field}" violated caveat (${caveat.op} ${JSON.stringify(caveat.value)})`,
        };
      }
    }

    const consumed = await this.nonceStore.consume(
      envelope.root.jti,
      envelope.root.maxUses,
      effectiveExp,
      now
    );

    if (!consumed.allowed) {
      return {
        ok: false,
        code: "REPLAY_EXHAUSTED",
        reason: "Agent-OTP lease has already been burned (maxUses exhausted)",
      };
    }

    return {
      ok: true,
      jti: envelope.root.jti,
      remainingUses: consumed.remaining,
      root: envelope.root,
    };
  }
}
