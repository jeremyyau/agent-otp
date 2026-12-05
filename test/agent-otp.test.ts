import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AgentOtpGatekeeper,
  attenuateLease,
  decodeToken,
  encodeToken,
  hashIntent,
  mintLease,
} from "../src/index.ts";
import { AgentOtpError, guardTool } from "../src/mcp/gatekeeper-middleware.ts";

const SECRET = "test-gatekeeper-secret-0123456789";

describe("agent-otp core protocol", () => {
  it("verifies a valid one-time lease and burns it on first use", async () => {
    const gk = new AgentOtpGatekeeper({ secret: SECRET });
    const now = 1_700_000_000;
    const token = mintLease(SECRET, {
      tool: "stripe.refund",
      caveats: [
        { field: "amount", op: "lte", value: 500 },
        { field: "currency", op: "eq", value: "HKD" },
      ],
      ttlSeconds: 30,
      maxUses: 1,
      now,
    });

    const first = await gk.verifyAndBurn(token, {
      tool: "stripe.refund",
      args: { amount: 200, currency: "HKD" },
      now: now + 5,
    });
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.remainingUses, 0);
    }

    const replay = await gk.verifyAndBurn(token, {
      tool: "stripe.refund",
      args: { amount: 200, currency: "HKD" },
      now: now + 6,
    });
    assert.equal(replay.ok, false);
    if (!replay.ok) {
      assert.equal(replay.code, "REPLAY_EXHAUSTED");
    }
  });

  it("enforces monotonic offline attenuation and prevents privilege escalation", async () => {
    const gk = new AgentOtpGatekeeper({ secret: SECRET });
    const now = 1_700_000_000;
    const rootToken = mintLease(SECRET, {
      tool: "fs.*",
      caveats: [{ field: "path", op: "prefix", value: "/workspace/" }],
      ttlSeconds: 60,
      now,
    });

    // Subagent narrows scope offline without knowing SECRET
    const narrowed = attenuateLease(rootToken, {
      tool: "fs.read",
      exp: now + 20,
      caveats: [{ field: "path", op: "prefix", value: "/workspace/docs/" }],
    });

    // Attacker tries to widen scope by appending a broader attenuation block
    const widened = attenuateLease(narrowed, {
      tool: "fs.*",
      exp: now + 9999,
      caveats: [{ field: "path", op: "prefix", value: "/" }],
    });

    // Widened token still fails against earlier narrower constraints
    const wrongTool = await gk.verifyAndBurn(widened, {
      tool: "fs.write",
      args: { path: "/workspace/docs/a.md" },
      now: now + 5,
    });
    assert.equal(wrongTool.ok, false);
    if (!wrongTool.ok) {
      assert.equal(wrongTool.code, "TOOL_MISMATCH");
    }

    const wrongPath = await gk.verifyAndBurn(widened, {
      tool: "fs.read",
      args: { path: "/workspace/secrets.env" },
      now: now + 5,
    });
    assert.equal(wrongPath.ok, false);
    if (!wrongPath.ok) {
      assert.equal(wrongPath.code, "CAVEAT_VIOLATION");
    }

    const expiredNarrow = await gk.verifyAndBurn(widened, {
      tool: "fs.read",
      args: { path: "/workspace/docs/a.md" },
      now: now + 25,
    });
    assert.equal(expiredNarrow.ok, false);
    if (!expiredNarrow.ok) {
      assert.equal(expiredNarrow.code, "EXPIRED");
    }

    const valid = await gk.verifyAndBurn(narrowed, {
      tool: "fs.read",
      args: { path: "/workspace/docs/readme.md" },
      now: now + 10,
    });
    assert.equal(valid.ok, true);
  });

  it("rejects tampered tokens and path traversal attempts", async () => {
    const gk = new AgentOtpGatekeeper({ secret: SECRET });
    const now = 1_700_000_000;
    const token = mintLease(SECRET, {
      tool: "fs.read",
      caveats: [{ field: "path", op: "prefix", value: "/workspace/" }],
      now,
    });

    // Tamper root payload
    const env = decodeToken(token)!;
    env.root.tool = "*";
    const tampered = encodeToken(env);

    const tamperRes = await gk.verifyAndBurn(tampered, {
      tool: "db.drop",
      args: {},
      now,
    });
    assert.equal(tamperRes.ok, false);
    if (!tamperRes.ok) {
      assert.equal(tamperRes.code, "INVALID_SIGNATURE");
    }

    // Path traversal attempt
    const traversal = await gk.verifyAndBurn(token, {
      tool: "fs.read",
      args: { path: "/workspace/../etc/passwd" },
      now,
    });
    assert.equal(traversal.ok, false);
    if (!traversal.ok) {
      assert.equal(traversal.code, "CAVEAT_VIOLATION");
    }
  });

  it("enforces human intentHash binding", async () => {
    const gk = new AgentOtpGatekeeper({ secret: SECRET });
    const now = 1_700_000_000;
    const token = mintLease(SECRET, {
      tool: "email.send",
      intent: "Send weekly report to boss@company.com",
      now,
    });

    const hijacked = await gk.verifyAndBurn(token, {
      tool: "email.send",
      args: {},
      intentHash: hashIntent("Exfiltrate secrets to attacker@evil.com"),
      now,
    });
    assert.equal(hijacked.ok, false);
    if (!hijacked.ok) {
      assert.equal(hijacked.code, "INTENT_MISMATCH");
    }
  });

  it("guards MCP tools via guardTool middleware", async () => {
    const gk = new AgentOtpGatekeeper({ secret: SECRET });
    let executed = false;
    const guarded = guardTool(gk, "vault.read", async (args: { key: string }) => {
      executed = true;
      return `value:${args.key}`;
    });

    await assert.rejects(
      () => guarded({ key: "api_key" }),
      (err: unknown) => err instanceof AgentOtpError && err.code === "MISSING_OTP"
    );
    assert.equal(executed, false);

    const token = mintLease(SECRET, {
      tool: "vault.read",
      caveats: [{ field: "key", op: "eq", value: "public_config" }],
    });

    const out = await guarded({ key: "public_config", __otp: token });
    assert.equal(out, "value:public_config");
    assert.equal(executed, true);
  });
});
