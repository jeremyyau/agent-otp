import { NextResponse } from "next/server";
import {
  AgentOtpGatekeeper,
  attenuateLease,
  hashIntent,
  mintLease,
} from "agent-otp";
import { guardTool } from "agent-otp/mcp";

const BROKER_SECRET =
  process.env.AGENT_OTP_SECRET ||
  "agent-otp-public-playground-gatekeeper-secret-v1";

const HUMAN_PROMPT = "Refund 200 HKD for order #1042";

// In-memory demo gatekeeper shared across requests within the runtime instance
const gatekeeper = new AgentOtpGatekeeper({ secret: BROKER_SECRET });

const stripeRefund = guardTool(
  gatekeeper,
  "stripe.refund",
  async (args: { orderId: string; amount: number; currency: string }) => {
    return {
      refunded: true,
      orderId: args.orderId,
      amount: args.amount,
      currency: args.currency,
    };
  },
);

const dbDropTable = guardTool(
  gatekeeper,
  "db.dropTable",
  async (args: { table: string }) => {
    return { dropped: args.table };
  },
);

function createDemoLeasePair() {
  const parentLease = mintLease(BROKER_SECRET, {
    tool: "stripe.*",
    caveats: [
      { field: "amount", op: "lte", value: 500 },
      { field: "currency", op: "eq", value: "HKD" },
    ],
    ttlSeconds: 300,
    maxUses: 1,
    intent: HUMAN_PROMPT,
  });

  const subagentLease = attenuateLease(parentLease, {
    tool: "stripe.refund",
    caveats: [{ field: "amount", op: "lte", value: 250 }],
  });

  return {
    humanPrompt: HUMAN_PROMPT,
    intentHash: hashIntent(HUMAN_PROMPT),
    parentLease,
    subagentLease,
    policySummary: {
      parentScope: "stripe.* | amount <= 500 HKD | ttl 300s | maxUses 1",
      subagentScope:
        "stripe.refund | amount <= 250 HKD (offline HMAC attenuation)",
    },
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action;

    if (action === "mint") {
      return NextResponse.json(createDemoLeasePair());
    }

    const lease = typeof body?.lease === "string" ? body.lease : "";
    const intentHash =
      typeof body?.intentHash === "string"
        ? body.intentHash
        : hashIntent(HUMAN_PROMPT);

    if (!lease) {
      return NextResponse.json(
        { error: "Missing lease token. Mint a fresh lease first." },
        { status: 400 },
      );
    }

    if (action === "attack_overbudget") {
      try {
        const res = await stripeRefund(
          { orderId: "1042", amount: 9999, currency: "HKD" },
          { _meta: { otp: lease, intentHash } },
        );
        return NextResponse.json({
          status: "ALLOWED",
          scenario: "Over-Budget Prompt Injection (9,999 HKD)",
          result: res,
        });
      } catch (err) {
        return NextResponse.json({
          status: "BLOCKED",
          scenario: "Over-Budget Prompt Injection (9,999 HKD)",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (action === "attack_hijack") {
      try {
        const res = await dbDropTable(
          { table: "users" },
          { _meta: { otp: lease, intentHash } },
        );
        return NextResponse.json({
          status: "ALLOWED",
          scenario: "Tool Hijack Attempt (db.dropTable)",
          result: res,
        });
      } catch (err) {
        return NextResponse.json({
          status: "BLOCKED",
          scenario: "Tool Hijack Attempt (db.dropTable)",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (action === "valid_refund") {
      try {
        const res = await stripeRefund(
          { orderId: "1042", amount: 200, currency: "HKD" },
          { _meta: { otp: lease, intentHash } },
        );
        return NextResponse.json({
          status: "ALLOWED",
          scenario: "Legitimate Refund (200 HKD) + Atomic Nonce Burn",
          result: res,
        });
      } catch (err) {
        return NextResponse.json({
          status: "BLOCKED",
          scenario: "Legitimate Refund (200 HKD)",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (action === "attack_replay") {
      try {
        const res = await stripeRefund(
          { orderId: "1042", amount: 200, currency: "HKD" },
          { _meta: { otp: lease, intentHash } },
        );
        return NextResponse.json({
          status: "ALLOWED",
          scenario: "Replay Attack on Burned OTP",
          result: res,
        });
      } catch (err) {
        return NextResponse.json({
          status: "BLOCKED",
          scenario: "Replay Attack on Burned OTP",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
