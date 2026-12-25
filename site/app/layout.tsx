import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://agent-otp.kwokyingfai.com"),
  title:
    "Agent-OTP: Zero-Trust One-Time Capability Leases for AI Agents and MCP",
  description:
    "Replace static API keys with short-lived, offline-attenuable cryptographic capability leases (aotp1.) verified and burned at the Gatekeeper boundary. Zero runtime dependencies.",
  openGraph: {
    title: "Agent-OTP: Zero-Trust One-Time Capability Leases for AI Agents",
    description:
      "Deterministic parameter caveats, offline Macaroon-style attenuation, and one-time nonce burn for MCP tools and autonomous agents.",
    url: "https://agent-otp.kwokyingfai.com",
    siteName: "Agent-OTP",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Agent-OTP: Zero-Trust One-Time Capability Leases for AI Agents",
    description:
      "Replace static API keys with short-lived, offline-attenuable cryptographic capability leases for MCP tools and autonomous agents.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
