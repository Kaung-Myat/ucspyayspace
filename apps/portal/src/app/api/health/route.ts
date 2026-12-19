import { NextResponse } from "next/server";
import { getAdminHost, getRootDomain } from "@/lib/env";

export async function GET() {
  const [rootDomain, adminHost] = await Promise.all([
    getRootDomain(),
    getAdminHost(),
  ]);

  return NextResponse.json({
    ok: true,
    service: "ucspyayspace-portal",
    rootDomain,
    adminHost,
  });
}
