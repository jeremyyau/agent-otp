import { attenuateLease, hashIntent, mintLease } from "agent-otp";
import { AgentOtpSimulator } from "./simulator";
import { CopyCommand } from "./components/CopyCommand";

export const dynamic = "force-dynamic";

const BROKER_SECRET =
  process.env.AGENT_OTP_SECRET ||
  "agent-otp-public-playground-gatekeeper-secret-v1";

const HUMAN_PROMPT = "Refund 200 HKD for order #1042";

const CONTACT_EMAIL = "jeremyyau@kwokyingfai.com";
const STRIPE_TEAM_URL =
  process.env.NEXT_PUBLIC_STRIPE_TEAM_URL ||
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Agent-OTP: Commercial Team License ($199/mo)")}`;
const STRIPE_SCALE_URL =
  process.env.NEXT_PUBLIC_STRIPE_SCALE_URL ||
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Agent-OTP: Scale License ($799/mo)")}`;
const ENTERPRISE_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Agent-OTP: Enterprise Licensing Inquiry")}`;

const QUICKSTART_CODE = `import { AgentOtpGatekeeper, attenuateLease, hashIntent, mintLease } from "agent-otp";
import { guardTool } from "agent-otp/mcp";

const gatekeeper = new AgentOtpGatekeeper({ secret: process.env.AGENT_OTP_SECRET! });

// 1. Wrap any trusted MCP or backend tool (real API keys stay inside)
const stripeRefund = guardTool(gatekeeper, "stripe.refund", async (args: { amount: number }) => {
  return { refunded: true, amount: args.amount };
});

// 2. Mint a single-use lease bound to human intent and parameter caveats
const parentLease = mintLease(process.env.AGENT_OTP_SECRET!, {
  tool: "stripe.*",
  caveats: [{ field: "amount", op: "lte", value: 500 }],
  ttlSeconds: 30,
  maxUses: 1,
  intent: "Refund 200 HKD for order #1042",
});

// 3. Parent agent delegates to subagent with offline monotonic attenuation
const subLease = attenuateLease(parentLease, {
  tool: "stripe.refund",
  caveats: [{ field: "amount", op: "lte", value: 250 }],
});

// 4. Execute through Gatekeeper (verifies HMAC chain, caveats, and burns nonce)
await stripeRefund(
  { amount: 200 },
  { _meta: { otp: subLease, intentHash: hashIntent("Refund 200 HKD for order #1042") } },
);`;

export default function Page() {
  const initialParentLease = mintLease(BROKER_SECRET, {
    tool: "stripe.*",
    caveats: [
      { field: "amount", op: "lte", value: 500 },
      { field: "currency", op: "eq", value: "HKD" },
    ],
    ttlSeconds: 300,
    maxUses: 1,
    intent: HUMAN_PROMPT,
  });

  const initialSubagentLease = attenuateLease(initialParentLease, {
    tool: "stripe.refund",
    caveats: [{ field: "amount", op: "lte", value: 250 }],
  });

  const initialIntentHash = hashIntent(HUMAN_PROMPT);

  return (
    <>
      <nav className="navbar">
        <div className="container navbar-inner">
          <a href="#" className="brand">
            <span>AGENT-OTP</span>
            <span className="brand-badge">v0.1 · Zero-Dep</span>
          </a>

          <div className="nav-links">
            <a href="#demo">Live Simulator</a>
            <a href="#comparison">Benchmarks</a>
            <a href="#architecture">Architecture</a>
            <a href="#pricing">Pricing</a>
            <a
              href="https://zenodo.org/records/24890541"
              target="_blank"
              rel="noreferrer"
            >
              Whitepaper
            </a>
            <a
              href="https://github.com/JeremyYau/agent-otp"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>

          <a href="#pricing" className="nav-cta">
            Commercial License
          </a>
        </div>
      </nav>

      <main>
        {/* HERO */}
        <section className="hero">
          <div className="container">
            <div className="eyebrow">
              <span>Zero-Trust Agent Authorization Protocol</span>
              <span>·</span>
              <span>Published on Zenodo</span>
            </div>

            <h1>
              Replace Static API Keys with{" "}
              <span className="hero-gradient">
                One-Time Cryptographic Leases for AI Agents &amp; MCP
              </span>
            </h1>

            <p className="hero-sub">
              Prompt injection is not a prompt problem. It is an authorization
              problem. <strong>Agent-OTP</strong> keeps real credentials out of
              the agent runtime and enforces deterministic parameter caveats,
              offline Macaroon-style attenuation, and atomic nonce burn at the
              Gatekeeper boundary.
            </p>

            <div className="hero-actions">
              <a href="#demo" className="btn btn-primary">
                Run Live Injection Simulator
              </a>
              <a href="#pricing" className="btn btn-secondary">
                Commercial Licensing
              </a>
              <CopyCommand command="npm install agent-otp" />
            </div>

            <div className="pill-row">
              <span className="pill">Zero Runtime Dependencies</span>
              <span className="pill">One-Time Nonce Burn (Anti-Replay)</span>
              <span className="pill">Offline Subagent Attenuation</span>
              <span className="pill">Drop-in MCP guardTool Middleware</span>
              <span className="pill">Dual-Licensed (GPL-3.0 / Commercial)</span>
            </div>
          </div>
        </section>

        {/* INTERACTIVE SIMULATOR */}
        <section id="demo" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-label">01 // Live Cryptographic Sandbox</div>
              <h2 className="section-title">
                Fire Real Prompt-Injection &amp; Replay Attacks Against the Gatekeeper
              </h2>
              <p className="section-desc">
                Every click executes live server-side verification using{" "}
                <code>agent-otp</code>. Try firing an over-budget refund, a tool
                hijack, a valid 200 HKD refund, and then replaying the burned
                token.
              </p>
            </div>

            <AgentOtpSimulator
              initialHumanPrompt={HUMAN_PROMPT}
              initialIntentHash={initialIntentHash}
              initialParentLease={initialParentLease}
              initialSubagentLease={initialSubagentLease}
            />
          </div>
        </section>

        {/* COMPARISON */}
        <section id="comparison" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-label">02 // Security Architecture Matrix</div>
              <h2 className="section-title">
                Deterministic Cryptography vs. Fragile Guardrails
              </h2>
              <p className="section-desc">
                Prompt guardrails can be jailbroken and static OAuth scopes let
                a compromised agent drain accounts. Agent-OTP bounds every single
                tool call mathematically.
              </p>
            </div>

            <div className="table-wrap">
              <table className="bench-table">
                <thead>
                  <tr>
                    <th>Authorization Model</th>
                    <th>Credential Isolation</th>
                    <th>Parameter Bounds</th>
                    <th>Offline Delegation</th>
                    <th>Replay Protection</th>
                    <th>Runtime Deps</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="highlight">
                    <td>
                      <strong>Agent-OTP (aotp1.)</strong>
                    </td>
                    <td className="ok">100% Isolated</td>
                    <td className="ok">Deterministic Caveats</td>
                    <td className="ok">HMAC Attenuation</td>
                    <td className="ok">Atomic Nonce Burn</td>
                    <td className="ok">0 (node:crypto)</td>
                  </tr>
                  <tr>
                    <td>Static API Keys / Broad OAuth</td>
                    <td className="bad">Exposed in Runtime</td>
                    <td className="bad">None</td>
                    <td className="bad">Full Secret Sharing</td>
                    <td className="bad">Unlimited Reuse</td>
                    <td>Low</td>
                  </tr>
                  <tr>
                    <td>LLM Prompt Guardrails</td>
                    <td className="bad">Bypassable</td>
                    <td className="warn">Probabilistic</td>
                    <td className="bad">None</td>
                    <td className="bad">None</td>
                    <td>High (Extra LLM Calls)</td>
                  </tr>
                  <tr>
                    <td>Heavy SaaS Auth Platforms</td>
                    <td className="ok">Isolated</td>
                    <td className="warn">Remote Policy Call</td>
                    <td className="bad">Requires Broker Roundtrip</td>
                    <td className="warn">Custom Setup</td>
                    <td className="bad">External SaaS / Vendor Lock</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ARCHITECTURE */}
        <section id="architecture" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-label">03 // Protocol Pipeline</div>
              <h2 className="section-title">
                Wrap Any MCP Tool in 3 Lines of Code
              </h2>
              <p className="section-desc">
                Built purely on native <code>node:crypto</code> primitives with
                built-in guards against prototype pollution and{" "}
                <code>..</code> path traversal.
              </p>
            </div>

            <div className="grid-3">
              <div className="arch-card">
                <div className="arch-num">STEP 01 // MINT LEASE</div>
                <h3>Intent-Bound Root Capability</h3>
                <p>
                  The trusted Broker mints a short-lived <code>aotp1.</code>{" "}
                  lease bound to a SHA-256 <code>intentHash</code>, tool
                  wildcard, numeric/allowlist caveats, and <code>maxUses</code>.
                </p>
              </div>

              <div className="arch-card">
                <div className="arch-num">STEP 02 // ATTENUATE OFFLINE</div>
                <h3>Monotonic Subagent Delegation</h3>
                <p>
                  Parent agents narrow permissions (tighter amount caps, exact
                  tool names, shorter TTL) offline via chained HMAC-SHA256
                  without ever seeing the root secret.
                </p>
              </div>

              <div className="arch-card">
                <div className="arch-num">STEP 03 // ATOMIC BURN</div>
                <h3>Deterministic Gatekeeper Check</h3>
                <p>
                  <code>guardTool</code> validates the full HMAC chain, checks
                  all runtime parameter caveats, and atomically burns the{" "}
                  <code>jti</code> nonce before invoking the real API.
                </p>
              </div>
            </div>

            <div className="code-panel">
              <div className="code-panel-head">
                <span>MCP &amp; Agent Tool Middleware Quickstart</span>
                <span>Zero Dependencies · TypeScript Native</span>
              </div>
              <pre>
                <code>{QUICKSTART_CODE}</code>
              </pre>
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section id="pricing" className="section">
          <div className="container">
            <div className="section-header">
              <div className="section-label">04 // Dual Licensing</div>
              <h2 className="section-title">
                Transparent Commercial Licensing
              </h2>
              <p className="section-desc">
                <code>agent-otp</code> is dual-licensed under{" "}
                <strong>GNU GPL-3.0</strong> for open-source projects and a{" "}
                <strong>Commercial License</strong> for proprietary AI products,
                fintech agents, and enterprise MCP deployments.
              </p>
            </div>

            <div className="pricing-grid">
              {/* OSS */}
              <div className="price-card">
                <div>
                  <div className="price-tier">Open Source</div>
                  <div className="price-amount">
                    $0 <span>/ forever</span>
                  </div>
                  <p className="price-sub">
                    GNU GPL-3.0 License for open-source agents &amp; research.
                  </p>
                  <ul className="price-list">
                    <li>Full zero-dependency cryptographic core</li>
                    <li>Offline HMAC attenuation &amp; caveat engine</li>
                    <li>Drop-in MCP guardTool middleware</li>
                    <li>Requires GPL-3.0 compliance</li>
                  </ul>
                </div>
                <a
                  href="https://github.com/JeremyYau/agent-otp"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  View on GitHub
                </a>
              </div>

              {/* TEAM */}
              <div className="price-card featured">
                <div>
                  <div className="price-tier">Commercial Team · Popular</div>
                  <div className="price-amount">
                    $199 <span>/ mo</span>
                  </div>
                  <p className="price-sub">
                    Or $1,990/year (2 months free). For startups shipping
                    production MCP &amp; AI agents.
                  </p>
                  <ul className="price-list">
                    <li>Closed-source Commercial License (GPL waiver)</li>
                    <li>Formal license certificate for customer audits</li>
                    <li>Distributed Redis NonceStore reference kit</li>
                    <li>Direct email support from author</li>
                  </ul>
                </div>
                <a
                  href={STRIPE_TEAM_URL}
                  className="btn btn-primary"
                  target={STRIPE_TEAM_URL.startsWith("http") ? "_blank" : undefined}
                  rel={STRIPE_TEAM_URL.startsWith("http") ? "noreferrer" : undefined}
                >
                  Get Team License
                </a>
              </div>

              {/* SCALE */}
              <div className="price-card">
                <div>
                  <div className="price-tier">Scale</div>
                  <div className="price-amount">
                    $799 <span>/ mo</span>
                  </div>
                  <p className="price-sub">
                    Or $7,990/year. For high-stakes fintech, ops, and multi-agent
                    platforms.
                  </p>
                  <ul className="price-list">
                    <li>Multi-service organization-wide GPL waiver</li>
                    <li>Audit log &amp; human-in-the-loop broker blueprint</li>
                    <li>Custom caveat &amp; threat-model review</li>
                    <li>Priority architecture &amp; integration support</li>
                  </ul>
                </div>
                <a
                  href={STRIPE_SCALE_URL}
                  className="btn btn-secondary"
                  target={STRIPE_SCALE_URL.startsWith("http") ? "_blank" : undefined}
                  rel={STRIPE_SCALE_URL.startsWith("http") ? "noreferrer" : undefined}
                >
                  Get Scale License
                </a>
              </div>

              {/* ENTERPRISE */}
              <div className="price-card">
                <div>
                  <div className="price-tier">Enterprise</div>
                  <div className="price-amount">
                    Custom <span>/ yr</span>
                  </div>
                  <p className="price-sub">
                    For regulated enterprises deploying zero-trust AI agent
                    fleets.
                  </p>
                  <ul className="price-list">
                    <li>VPC / self-hosted broker architecture</li>
                    <li>SOC2 / ISO27001 audit documentation support</li>
                    <li>Dedicated SLA &amp; security consulting</li>
                    <li>Invoice / wire transfer billing</li>
                  </ul>
                </div>
                <a href={ENTERPRISE_MAILTO} className="btn btn-secondary">
                  Contact Jeremy
                </a>
              </div>
            </div>

            <p className="price-note">
              Need a GPL-3.0 commercial waiver, invoice, or architecture review?
              Email{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                style={{ color: "var(--accent)", textDecoration: "underline" }}
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>

        {/* SUITE CROSS-LINK */}
        <section
          className="section"
          style={{ paddingTop: "2.5rem", paddingBottom: "3.5rem" }}
        >
          <div className="container">
            <div className="suite-banner">
              <div>
                <div
                  className="section-label"
                  style={{ marginBottom: "0.25rem" }}
                >
                  Also in the Sovereign Security Suite
                </div>
                <h3 style={{ margin: "0 0 0.35rem", fontSize: "1.18rem" }}>
                  SCIPIO SDK: Zero-Hydration Anti-Scraping Defense for React
                  Server Components
                </h3>
                <p
                  style={{
                    margin: 0,
                    color: "var(--text-muted)",
                    fontSize: "0.9rem",
                  }}
                >
                  Stop automated LLM crawlers and content scrapers using 30s
                  HMAC DOM permutation and Markov honeypots with 0 KB client JS.
                </p>
              </div>
              <a
                href="https://scipio.kwokyingfai.com"
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary"
              >
                Explore SCIPIO SDK →
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            © {new Date().getFullYear()} Jeremy Yau · Agent-OTP Protocol.
          </div>
          <div className="footer-links">
            <a
              href="https://github.com/JeremyYau/agent-otp"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            <a
              href="https://www.npmjs.com/package/agent-otp"
              target="_blank"
              rel="noreferrer"
            >
              npm
            </a>
            <a
              href="https://zenodo.org/records/24890541"
              target="_blank"
              rel="noreferrer"
            >
              Zenodo Whitepaper
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
        </div>
      </footer>
    </>
  );
}
