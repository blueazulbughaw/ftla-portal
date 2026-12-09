import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { afterSignIn, joinPendingOrg } from "@/lib/join";

// The link in the sign-up email lands here. We swap its code for a signed-in session.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(request.cookies.get("after_login")?.value ?? null);
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // They signed up through a community's page or invite link: make them one of its members.
      const org = await joinPendingOrg(supabase, data.user, request.cookies.get("join_org")?.value);
      const res = NextResponse.redirect(`${origin}${afterSignIn(next, org)}`);
      res.cookies.delete("after_login");
      res.cookies.delete("join_org");
      return res;
    }
  }
  // A confirmation link opened on a different phone or computer than the one used to sign up
  // can't sign them in here, but their email is confirmed. Signing in finishes joining the community.
  return NextResponse.redirect(`${origin}/login?info=${encodeURIComponent("If you just confirmed your email, you're all set. Sign in below to continue.")}`);
}

/** Only allow going back to a page on this site. */
function safeNext(n: string | null): string {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/hub";
}
