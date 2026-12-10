import { safePath } from "@/lib/safe-path";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { afterSignIn, joinPendingOrg } from "@/lib/join";

// Links in Supabase's emails (confirm your account, reset your password) and Google sign-in land here.
// We swap the link's code for a signed-in session, then go on to the page that was asked for.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Email templates can also send a token_hash (works even when the link opens in a different browser).
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const resetting = type === "recovery" || request.cookies.get("auth_flow")?.value === "recovery";
  const next = resetting ? "/login/new-password" : safeNext(request.cookies.get("after_login")?.value ?? null);
  if (code || (tokenHash && type)) {
    const supabase = await createClient();
    const { data, error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type! });
    if (!error) {
      // They signed up through a community's page or invite link: make them one of its members.
      const org = resetting ? null : await joinPendingOrg(supabase, data.user, request.cookies.get("join_org")?.value);
      const res = NextResponse.redirect(`${origin}${afterSignIn(next, org)}`);
      res.cookies.delete("after_login");
      res.cookies.delete("join_org");
      res.cookies.delete("auth_flow");
      return res;
    }
  }
  // A reset link that expired, or was opened in a different browser than the one that asked for it.
  if (resetting) {
    return NextResponse.redirect(`${origin}/login/forgot?error=${encodeURIComponent("That reset link didn't work. It may have expired, or been opened in a different browser. Send yourself a new one below, and open it on this device.")}`);
  }
  // A confirmation link opened on a different phone or computer than the one used to sign up
  // can't sign them in here, but their email is confirmed. Signing in finishes joining the community.
  return NextResponse.redirect(`${origin}/login?info=${encodeURIComponent("If you just confirmed your email, you're all set. Sign in below to continue.")}`);
}

/** Only allow going back to a page on this site. */
function safeNext(n: string | null): string {
  return safePath(n);
}
