import Link from "next/link";
import { Github, Shield } from "lucide-react";
import { signIn } from "@/lib/auth";
import { getEnv, getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

interface SignInPageProps {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const callbackUrl = params.callbackUrl ?? "/dashboard";
  const [env, rootDomain] = await Promise.all([getEnv(), getRootDomain()]);
  const githubEnabled = Boolean(
    (env.AUTH_GITHUB_ID ?? env.GITHUB_CLIENT_ID) &&
      (env.AUTH_GITHUB_SECRET ?? env.GITHUB_CLIENT_SECRET),
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-[#18181b] p-7">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="UCSPyaySpace"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-zinc-800"
          />
          <div>
            <h1 className="text-sm font-semibold text-zinc-100">UCSPyaySpace</h1>
            <p className="font-mono text-[11px] text-zinc-500">{rootDomain}</p>
          </div>
        </div>

        <p className="mt-5 text-sm text-zinc-400">
          Sign in to manage your custom subdomain, showcase profile, and site
          analytics.
        </p>

        {params.error && (
          <div className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            Authentication failed ({params.error}). Please try again.
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: callbackUrl });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2.5 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white"
            >
              <Shield className="h-4 w-4" />
              Continue with Google
            </button>
          </form>

          {githubEnabled && (
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: callbackUrl });
              }}
            >
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2.5 rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800"
              >
                <Github className="h-4 w-4" />
                Continue with GitHub
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">
          <Link href="/" className="transition hover:text-zinc-300">
            Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
