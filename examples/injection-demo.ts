import { AgentOtpGatekeeper, attenuateLease, hashIntent, mintLease } from "../src/index.ts";
import { guardTool } from "../src/mcp/gatekeeper-middleware.ts";

const BROKER_SECRET = "super-secret-gatekeeper-key-never-exposed-to-agent";
const gatekeeper = new AgentOtpGatekeeper({ secret: BROKER_SECRET });

// Trusted backend tools (the Agent never sees Stripe/DB credentials)
const stripeRefund = guardTool(
  gatekeeper,
  "stripe.refund",
  async (args: { orderId: string; amount: number; currency: string }) => {
    return { refunded: true, orderId: args.orderId, amount: args.amount, currency: args.currency };
  }
);

const dbDropTable = guardTool(gatekeeper, "db.dropTable", async (args: { table: string }) => {
  return { dropped: args.table };
});

async function runDemo() {
  const humanPrompt = "Refund 200 HKD for order #1042";
  const intentHash = hashIntent(humanPrompt);

  // 1. Broker mints a 1-time lease bound to human intent & parameter boundaries
  const parentLease = mintLease(BROKER_SECRET, {
    tool: "stripe.*",
    caveats: [
      { field: "amount", op: "lte", value: 500 },
      { field: "currency", op: "eq", value: "HKD" },
    ],
    ttlSeconds: 30,
    maxUses: 1,
    intent: humanPrompt,
  });

  // 2. Parent Agent delegates to Subagent, offline-attenuating to max 250 HKD & exact tool
  const subagentLease = attenuateLease(parentLease, {
    tool: "stripe.refund",
    caveats: [{ field: "amount", op: "lte", value: 250 }],
  });

  console.log("--- Attack 1: Prompt Injection tries over-budget refund (9999 HKD) ---");
  try {
    await stripeRefund(
      { orderId: "1042", amount: 9999, currency: "HKD" },
      { _meta: { otp: subagentLease, intentHash } }
    );
  } catch (err) {
    console.log("Blocked:", (err as Error).message);
  }

  console.log("\n--- Attack 2: Prompt Injection tries tool hijack (db.dropTable) ---");
  try {
    await dbDropTable({ table: "users" }, { _meta: { otp: subagentLease, intentHash } });
  } catch (err) {
    console.log("Blocked:", (err as Error).message);
  }

  console.log("\n--- Legitimate Execution: Subagent refunds 200 HKD ---");
  const res = await stripeRefund(
    { orderId: "1042", amount: 200, currency: "HKD" },
    { _meta: { otp: subagentLease, intentHash } }
  );
  console.log("Success:", res);

  console.log("\n--- Attack 3: Replay Attack reuses the burned OTP ---");
  try {
    await stripeRefund(
      { orderId: "1042", amount: 200, currency: "HKD" },
      { _meta: { otp: subagentLease, intentHash } }
    );
  } catch (err) {
    console.log("Blocked:", (err as Error).message);
  }
}

runDemo().catch(console.error);
