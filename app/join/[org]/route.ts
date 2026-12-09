import { NextResponse, type NextRequest } from "next/server";
import { cleanOrgSlug } from "@/lib/slugs";

// A community's invite link, /join/<community>. Signing in or signing up from it makes you a
// member right away, and you land on that community's page.
export async function GET(request: NextRequest, { params }: { params: Promise<{ org: string }> }) {
  const org = cleanOrgSlug((await params).org);
  const { origin } = new URL(request.url);
  if (!org) return NextResponse.redirect(`${origin}/login`);
  return NextResponse.redirect(`${origin}/login?org=${org}&next=${encodeURIComponent(`/${org}`)}`);
}
