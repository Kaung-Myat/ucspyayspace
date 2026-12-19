import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#18181b] p-7">
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-400">
          <ShieldAlert className="h-4 w-4" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-zinc-100">
          Admin access required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Your account is signed in, but it does not have administrator
          privileges for the UCSPyaySpace Command Center.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/signin"
            className="rounded-md bg-zinc-100 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
          >
            Switch account
          </Link>
          <Link
            href="/"
            className="rounded-md border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}
