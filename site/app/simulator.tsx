"use client";

import { useState } from "react";

interface SimLogEntry {
  id: number;
  status: "ALLOWED" | "BLOCKED";
  scenario: string;
  detail: string;
}

interface SimulatorProps {
  initialHumanPrompt: string;
  initialIntentHash: string;
  initialParentLease: string;
  initialSubagentLease: string;
}

export function AgentOtpSimulator({
  initialHumanPrompt,
  initialIntentHash,
  initialParentLease,
  initialSubagentLease,
}: SimulatorProps) {
  const [parentLease, setParentLease] = useState(initialParentLease);
  const [subagentLease, setSubagentLease] = useState(initialSubagentLease);
  const [intentHash, setIntentHash] = useState(initialIntentHash);
  const [nonceBurned, setNonceBurned] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [logs, setLogs] = useState<SimLogEntry[]>([]);

  const handleMintFresh = async () => {
    setLoading("mint");
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mint" }),
      });
      const data = await res.json();
      if (res.ok) {
        setParentLease(data.parentLease);
        setSubagentLease(data.subagentLease);
        setIntentHash(data.intentHash);
        setNonceBurned(false);
        setLogs([]);
      }
    } finally {
      setLoading(null);
    }
  };

  const runAction = async (
    action:
      | "attack_overbudget"
      | "attack_hijack"
      | "valid_refund"
      | "attack_replay",
  ) => {
    setLoading(action);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          lease: subagentLease,
          intentHash,
        }),
      });
      const data = await res.json();
      const status: "ALLOWED" | "BLOCKED" =
        data.status === "ALLOWED" ? "ALLOWED" : "BLOCKED";

      if (action === "valid_refund" && status === "ALLOWED") {
        setNonceBurned(true);
      }

      const detail =
        status === "ALLOWED"
          ? JSON.stringify(data.result)
          : data.reason || data.error || "Rejected by Gatekeeper";

      setLogs((prev) => [
        {
          id: Date.now() + Math.random(),
          status,
          scenario: data.scenario || action,
          detail,
        },
        ...prev,
      ]);
    } finally {
      setLoading(null);
    }
  };

  const latest = logs[0];

  return (
    <div className="demo-shell">
      <div className="sim-top-bar">
        <div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
            Authorized Human Intent:{" "}
            <strong style={{ color: "var(--text)" }}>
              &ldquo;{initialHumanPrompt}&rdquo;
            </strong>
          </div>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              color: "var(--accent)",
              marginTop: "0.2rem",
            }}
          >
            Attenuated Subagent Scope: stripe.refund | amount &lt;= 250 HKD |
            maxUses: 1
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
          <span className={nonceBurned ? "badge-red" : "badge-green"}>
            {nonceBurned ? "Nonce Status: BURNED" : "Nonce Status: ACTIVE"}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: "0.45rem 0.9rem", fontSize: "0.82rem" }}
            disabled={loading !== null}
            onClick={() => void handleMintFresh()}
          >
            {loading === "mint" ? "Minting..." : "Mint Fresh Lease"}
          </button>
        </div>
      </div>

      {/* 4 Attack / Execution Triggers */}
      <div className="scenario-grid">
        <button
          type="button"
          className="scenario-btn attack"
          disabled={loading !== null}
          onClick={() => void runAction("attack_overbudget")}
        >
          <span className="scenario-tag red">Attack 01 // Injection</span>
          <span className="scenario-name">Over-Budget Refund</span>
          <span className="scenario-meta">amount: 9999 HKD (&gt; 250)</span>
        </button>

        <button
          type="button"
          className="scenario-btn attack"
          disabled={loading !== null}
          onClick={() => void runAction("attack_hijack")}
        >
          <span className="scenario-tag red">Attack 02 // Hijack</span>
          <span className="scenario-name">Tool Escalation</span>
          <span className="scenario-meta">db.dropTable(&quot;users&quot;)</span>
        </button>

        <button
          type="button"
          className="scenario-btn valid"
          disabled={loading !== null}
          onClick={() => void runAction("valid_refund")}
        >
          <span className="scenario-tag green">Legitimate // Burn</span>
          <span className="scenario-name">Valid 200 HKD Refund</span>
          <span className="scenario-meta">stripe.refund (burns jti)</span>
        </button>

        <button
          type="button"
          className="scenario-btn attack"
          disabled={loading !== null}
          onClick={() => void runAction("attack_replay")}
        >
          <span className="scenario-tag red">Attack 03 // Replay</span>
          <span className="scenario-name">Reuse Burned OTP</span>
          <span className="scenario-meta">Run after valid refund</span>
        </button>
      </div>

      {/* Inspector & Gatekeeper Audit Log */}
      <div className="compare-grid">
        <div className="compare-card">
          <div className="card-head">
            <strong style={{ fontSize: "0.94rem" }}>
              Active Cryptographic Lease (aotp1.)
            </strong>
            <span className="badge-blue">Chained HMAC-SHA256</span>
          </div>

          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            Subagent Attenuated Token (root secret never leaves Gatekeeper):
          </div>
          <div className="mono-box">{subagentLease}</div>

          <div
            style={{
              fontSize: "0.76rem",
              fontFamily: "var(--font-mono)",
              color: "var(--text-muted)",
              display: "flex",
              justifyContent: "space-between",
              gap: "0.5rem",
              flexWrap: "wrap",
            }}
          >
            <span>Parent: stripe.* (&lt;= 500 HKD)</span>
            <span>Root Length: {parentLease.length} chars</span>
          </div>
        </div>

        <div
          className={`compare-card ${
            latest
              ? latest.status === "ALLOWED"
                ? "allowed"
                : "blocked"
              : ""
          }`}
        >
          <div className="card-head">
            <strong style={{ fontSize: "0.94rem" }}>
              Gatekeeper Enforcement Log
            </strong>
            {latest ? (
              <span
                className={
                  latest.status === "ALLOWED" ? "badge-green" : "badge-red"
                }
              >
                {latest.status}
              </span>
            ) : (
              <span className="badge-blue">Awaiting Trigger</span>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="mono-box" style={{ color: "var(--text-muted)" }}>
              Click any of the 4 scenarios above to execute a real server-side
              Gatekeeper verification using agent-otp.
            </div>
          ) : (
            <div className="log-list">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`log-item ${
                    entry.status === "ALLOWED" ? "allowed" : "blocked"
                  }`}
                >
                  <div>
                    <strong>[{entry.status}]</strong> {entry.scenario}
                  </div>
                  <div style={{ opacity: 0.9, marginTop: "0.2rem" }}>
                    {entry.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
