import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Agent-OTP: Zero-Trust One-Time Capability Leases for AI Agents and MCP";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#070a11",
          backgroundImage:
            "radial-gradient(circle at 18% 0%, rgba(56, 189, 248, 0.18), transparent 55%), radial-gradient(circle at 85% 100%, rgba(16, 185, 129, 0.14), transparent 50%)",
          color: "#f1f5f9",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "14px",
                height: "14px",
                borderRadius: "999px",
                backgroundColor: "#10b981",
              }}
            />
            <span
              style={{
                fontSize: "24px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "#38bdf8",
              }}
            >
              AGENT-OTP
            </span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              color: "#6ee7b7",
              fontSize: "18px",
              fontWeight: 600,
              fontFamily: "monospace",
            }}
          >
            aotp1.&lt;payload&gt;
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "56px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              color: "#f8fafc",
            }}
          >
            Zero-Trust One-Time Leases for AI Agents.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#94a3b8",
            }}
          >
            Replace static API keys with short-lived, offline-attenuable
            cryptographic capability leases verified and burned at the
            Gatekeeper boundary.
          </div>
        </div>

        {/* Gatekeeper enforcement cards */}
        <div style={{ display: "flex", gap: "16px", width: "100%" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "18px 20px",
              borderRadius: "14px",
              backgroundColor: "#090d16",
              border: "1px solid rgba(244, 63, 94, 0.45)",
            }}
          >
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#fb7185",
                fontFamily: "monospace",
              }}
            >
              CAVEAT_VIOLATION
            </span>
            <span style={{ fontSize: "17px", color: "#e2e8f0" }}>
              refund(9999 HKD) blocked by max: 500 caveat
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "18px 20px",
              borderRadius: "14px",
              backgroundColor: "#090d16",
              border: "1px solid rgba(245, 158, 11, 0.45)",
            }}
          >
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#fbbf24",
                fontFamily: "monospace",
              }}
            >
              TOOL_MISMATCH
            </span>
            <span style={{ fontSize: "17px", color: "#e2e8f0" }}>
              db.dropTable() denied outside lease scope
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "18px 20px",
              borderRadius: "14px",
              backgroundColor: "#0d1220",
              border: "1px solid rgba(16, 185, 129, 0.45)",
            }}
          >
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#34d399",
                fontFamily: "monospace",
              }}
            >
              ALLOWED + BURNED
            </span>
            <span style={{ fontSize: "17px", color: "#e2e8f0" }}>
              refund(200 HKD) verified once, replay blocked
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.18)",
            paddingTop: "18px",
          }}
        >
          <div style={{ display: "flex", gap: "16px", fontSize: "17px", color: "#cbd5e1" }}>
            <span>Zero Runtime Deps</span>
            <span style={{ color: "#475569" }}>•</span>
            <span>Offline Attenuation</span>
            <span style={{ color: "#475569" }}>•</span>
            <span>MCP Ready</span>
          </div>
          <span
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "#38bdf8",
              fontFamily: "monospace",
            }}
          >
            agent-otp.kwokyingfai.com
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
