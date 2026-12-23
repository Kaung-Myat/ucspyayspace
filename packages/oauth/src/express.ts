import {
  createUCSPyayAuth,
  type UCSPyayAuthConfig,
  type UCSPyayTokenResponse,
  type UCSPyayUser,
} from "./index.js";

const COOKIE_PREFIX = "ucspyay_oauth_";

interface ExpressLikeRequest {
  url?: string;
  protocol?: string;
  headers: { cookie?: string; host?: string; [key: string]: unknown };
  query?: Record<string, unknown>;
}

interface ExpressLikeResponse {
  status(code: number): ExpressLikeResponse;
  json(body: unknown): void;
  redirect(url: string): void;
  setHeader(name: string, value: string | string[]): void;
  getHeader?(name: string): number | string | string[] | undefined;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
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

function appendSetCookie(res: ExpressLikeResponse, cookie: string) {
  const existing = res.getHeader?.("Set-Cookie");
  if (!existing) {
    res.setHeader("Set-Cookie", [cookie]);
  } else if (Array.isArray(existing)) {
    res.setHeader("Set-Cookie", [...existing, cookie]);
  } else {
    res.setHeader("Set-Cookie", [String(existing), cookie]);
  }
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

export interface ExpressAuthConfig extends UCSPyayAuthConfig {
  /** Called after successful login verification. Save your session & call res.redirect(...). */
  onSuccess: (ctx: {
    user: UCSPyayUser;
    tokens: UCSPyayTokenResponse;
    req: ExpressLikeRequest;
    res: ExpressLikeResponse;
  }) => void | Promise<void>;
  /** Optional error handler. Defaults to 400 JSON. */
  onError?: (
    error: Error,
    req: ExpressLikeRequest,
    res: ExpressLikeResponse,
  ) => void | Promise<void>;
}

/**
 * Create zero-dependency Express.js / Connect route handlers.
 * Usage:
 *   app.get("/auth/login", auth.login);
 *   app.get("/auth/callback", auth.callback);
 */
export function createExpressAuth(config: ExpressAuthConfig) {
  const auth = createUCSPyayAuth(config);

  async function login(req: ExpressLikeRequest, res: ExpressLikeResponse): Promise<void> {
    const isSecure = req.protocol === "https:";
    const { url, state, nonce, codeVerifier } = await auth.createAuthorizationUrl();

    appendSetCookie(res, makeCookie("state", state, 600, isSecure));
    appendSetCookie(res, makeCookie("nonce", nonce, 600, isSecure));
    if (codeVerifier) {
      appendSetCookie(res, makeCookie("verifier", codeVerifier, 600, isSecure));
    }

    res.redirect(url);
  }

  async function callback(req: ExpressLikeRequest, res: ExpressLikeResponse): Promise<void> {
    const isSecure = req.protocol === "https:";
    const cookies = parseCookies(req.headers.cookie);

    const parsedUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const getParam = (key: string): string | null => {
      const q = req.query?.[key];
      if (typeof q === "string") return q;
      return parsedUrl.searchParams.get(key);
    };

    appendSetCookie(res, makeCookie("state", "", 0, isSecure));
    appendSetCookie(res, makeCookie("nonce", "", 0, isSecure));
    appendSetCookie(res, makeCookie("verifier", "", 0, isSecure));

    try {
      const errorParam = getParam("error");
      if (errorParam) {
        throw new Error(getParam("error_description") ?? errorParam);
      }

      const code = getParam("code");
      if (!code) {
        throw new Error("Missing authorization code.");
      }

      const { user, tokens } = await auth.handleCallback({
        code,
        state: getParam("state"),
        expectedState: cookies[`${COOKIE_PREFIX}state`],
        nonce: cookies[`${COOKIE_PREFIX}nonce`],
        codeVerifier: cookies[`${COOKIE_PREFIX}verifier`],
      });

      await config.onSuccess({ user, tokens, req, res });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (config.onError) {
        await config.onError(error, req, res);
      } else {
        res.status(400).json({ error: error.message });
      }
    }
  }

  return { auth, login, callback };
}
