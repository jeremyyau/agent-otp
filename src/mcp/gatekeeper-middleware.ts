import type { AgentOtpGatekeeper } from "../core/gatekeeper.ts";
import type { VerifyErrorCode } from "../core/types.ts";

export class AgentOtpError extends Error {
  readonly code: VerifyErrorCode | "MISSING_OTP";

  constructor(code: VerifyErrorCode | "MISSING_OTP", message: string) {
    super(`[Agent-OTP:${code}] ${message}`);
    this.name = "AgentOtpError";
    this.code = code;
  }
}

export interface McpToolMeta {
  _meta?: {
    otp?: string;
    intentHash?: string;
  };
}

export interface GuardToolOptions {
  /** Field name in args if _meta.otp is not provided (default: "__otp"). */
  argField?: string;
}

/**
 * Wraps any MCP or agent tool handler with zero-trust Agent-OTP verification.
 * Strips the OTP field from args before invoking the underlying trusted handler.
 */
export function guardTool<TArgs extends Record<string, unknown>, TResult>(
  gatekeeper: AgentOtpGatekeeper,
  toolName: string,
  handler: (args: TArgs) => Promise<TResult> | TResult,
  options: GuardToolOptions = {}
): (args: TArgs & Record<string, unknown>, extra?: McpToolMeta) => Promise<TResult> {
  const argField = options.argField ?? "__otp";

  return async (rawArgs, extra) => {
    const tokenFromMeta = extra?._meta?.otp;
    const tokenFromArg = typeof rawArgs[argField] === "string" ? (rawArgs[argField] as string) : undefined;
    const token = tokenFromMeta ?? tokenFromArg;

    if (!token) {
      throw new AgentOtpError("MISSING_OTP", `Tool "${toolName}" requires a valid Agent-OTP lease`);
    }

    const cleanArgs = { ...rawArgs };
    delete cleanArgs[argField];

    const verdict = await gatekeeper.verifyAndBurn(token, {
      tool: toolName,
      args: cleanArgs,
      intentHash: extra?._meta?.intentHash,
    });

    if (!verdict.ok) {
      throw new AgentOtpError(verdict.code, verdict.reason);
    }

    return handler(cleanArgs as TArgs);
  };
}
