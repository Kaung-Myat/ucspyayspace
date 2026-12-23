import {
  createUCSPyayAuth,
  type UCSPyayAuthConfig,
  type UCSPyayTokenResponse,
  type UCSPyayUser,
} from "./index.js";

const COOKIE_PREFIX = "ucspyay_oauth_";

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function makeCookie(name: string, value: string, maxAge: number, secure: boolean): string {
  const attrs = [
    `${COOKIE_PREFIX}${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) attrs.push("Secure");
  return attrs.join("; ");
}

export interface NextAuthHandlersConfig extends UCSPyayAuthConfig {
  /** Called after successful OAuth callback verification. Return your own Response/redirect. */
  onSuccess: (ctx: {
    user: UCSPyayUser;
    tokens: UCSPyayTokenResponse;
    request: Request;
  }) => Response | Promise<Response>;
  /** Optional error handler. Defaults to a JSON 400 response. */
  onError?: (error: Error, request: Request) => Response | Promise<Response>;
}

/**
 * Create Web-standard Route Handlers for Next.js App Router, Bun.serve, or Hono.
 * Export `login` from `/api/auth/login/route.ts` and `callback` from `/api/auth/callback/route.ts`.
 */
export function createNextAuthHandlers(config: NextAuthHandlersConfig) {
  const auth = createUCSPyayAuth(config);

  async function login(request: Request): Promise<Response> {
    const isSecure = new URL(request.url).protocol === "https:";
    const { url, state, nonce, codeVerifier } = await auth.createAuthorizationUrl();

    const headers = new Headers({ Location: url });
    headers.append("Set-Cookie", makeCookie("state", state, 600, isSecure));
    headers.append("Set-Cookie", makeCookie("nonce", nonce, 600, isSecure));
    if (codeVerifier) {
      headers.append("Set-Cookie", makeCookie("verifier", codeVerifier, 600, isSecure));
    }

    return new Response(null, { status: 302, headers });
  }

  async function callback(request: Request): Promise<Response> {
    const reqUrl = new URL(request.url);
    const isSecure = reqUrl.protocol === "https:";
    const cookies = parseCookies(request.headers.get("cookie"));

    const errorParam = reqUrl.searchParams.get("error");
    const code = reqUrl.searchParams.get("code");
    const state = reqUrl.searchParams.get("state");

    const clearCookies = (res: Response) => {
      res.headers.append("Set-Cookie", makeCookie("state", "", 0, isSecure));
      res.headers.append("Set-Cookie", makeCookie("nonce", "", 0, isSecure));
      res.headers.append("Set-Cookie", makeCookie("verifier", "", 0, isSecure));
      return res;
    };

    try {
      if (errorParam) {
        throw new Error(
          reqUrl.searchParams.get("error_description") ?? errorParam,
        );
      }
      if (!code) {
        throw new Error("Missing authorization code.");
      }

      const { user, tokens } = await auth.handleCallback({
        code,
        state,
        expectedState: cookies[`${COOKIE_PREFIX}state`],
        nonce: cookies[`${COOKIE_PREFIX}nonce`],
        codeVerifier: cookies[`${COOKIE_PREFIX}verifier`],
      });

      const response = await config.onSuccess({ user, tokens, request });
      return clearCookies(response);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const response = config.onError
        ? await config.onError(error, request)
        : new Response(JSON.stringify({ error: error.message }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
      return clearCookies(response);
    }
  }

  return { auth, login, callback };
}
