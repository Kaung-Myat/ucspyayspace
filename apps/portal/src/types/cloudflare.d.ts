import type {
  D1Database,
  Fetcher,
  KVNamespace,
  R2Bucket,
} from "@cloudflare/workers-types";

export interface PortalEnv {
  DB: D1Database;
  UCSPYAYSPACE_KV: KVNamespace;
  UCSPYAYSPACE_ASSETS?: R2Bucket;
  ASSETS?: Fetcher;
  ROOT_DOMAIN?: string;
  ADMIN_HOST?: string;
  ADMIN_EMAIL?: string;
  AUTH_SECRET?: string;
  AUTH_TRUST_HOST?: string;
  AUTH_GOOGLE_ID?: string;
  AUTH_GOOGLE_SECRET?: string;
  AUTH_GITHUB_ID?: string;
  AUTH_GITHUB_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
}
