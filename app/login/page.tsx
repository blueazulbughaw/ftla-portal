import { safePath } from "@/lib/safe-path";
import { redirect } from "next/navigation";
import { createClient, getUser, supabaseConfigured } from "@/lib/supabase/server";
import { getOrg } from "@/lib/data";
import { cleanOrgSlug } from "@/lib/slugs";
import { resendConfirmation, signIn, signInWithGoogle, signOut, signUp, startOver } from "./actions";
import { cookies } from "next/headers";
import Link from "next/link";
import { isSiteAdmin } from "@/lib/site-admin";
import { afterSignIn, joinPendingOrg } from "@/lib/join";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; info?: string; next?: string; org?: string; mode?: string; sent?: string }>;
}) {
  const { error, info, next, org: orgParam, mode: modeParam, sent } = await searchParams;
  // Two tabs: "I have an account" (the default) and "I'm new here".
  const mode = modeParam === "new" ? "new" : "signin";
  const goTo = safePath(next);
  // Signing up from an organization's page makes you one of its members.
  const org = cleanOrgSlug(orgParam) ? await getOrg(cleanOrgSlug(orgParam)!) : null;
  const user = await getUser();
  if (user) {
    const siteAdmin = await isSiteAdmin();
    // A member opening an invite link: join and go straight there.
    if (org && !siteAdmin) {
      const joined = await joinPendingOrg(await createClient(), user, org.slug);
      redirect(afterSignIn(goTo, joined));
    }
    // Otherwise say who is signed in, and let them switch to another account.
    const here = `/login?${new URLSearchParams({ next: goTo, ...(org ? { org: org.slug } : {}) }).toString()}`;
    return (
      <main className="wrap narrow section">
        <div className="block">
          <p className="label">{org ? org.name : "Signed in"}</p>
          <h1 className="h2">You&apos;re signed in as {user.email}</h1>
          {siteAdmin && <p className="soft">This is the site admin account. To use a member&apos;s account, sign out first.</p>}
          <div className="row">
            <Link href={siteAdmin ? "/ch-admin" : goTo} className="btn">Continue as {user.email}</Link>
            <form action={signOut}>
              <input type="hidden" name="then" value={here} />
              <button className="btn ghost">Sign out and use another account</button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  // The page to return to and the organization, kept on every link and form here.
  const keep = { next: goTo, ...(org ? { org: org.slug } : {}) };
  const tabHref = (m: "signin" | "new") => `/login?${new URLSearchParams({ ...keep, ...(m === "new" ? { mode: "new" } : {}) }).toString()}`;
  const hidden = (
    <>
      <input type="hidden" name="next" value={goTo} />
      {org && <input type="hidden" name="org" value={org.slug} />}
      <input type="hidden" name="mode" value={mode} />
    </>
  );

  // Just created an account: a full "Check your inbox" screen, so it's clear what happens next.
  const sentTo = sent ? (await cookies()).get("signup_email")?.value : undefined;
  if (sentTo) {
    return (
      <main className="wrap narrow section">
        <div className="block">
          <p className="label">{org ? org.name : "Almost there"}</p>
          <h1 className="h2">Check your inbox</h1>
          <p>
            We sent a link to <b>{sentTo}</b>. Open it to confirm your email and finish creating your account.
          </p>
          <p className="soft">
            Don&apos;t see it after a few minutes? Check your spam or promotions folder.
          </p>
          {error && <p className="notice error" role="alert">{error}</p>}
          {info && <p className="notice" role="status">{info}</p>}
          <div className="row">
            <form action={resendConfirmation}>
              {hidden}
              <button className="btn">Resend the email</button>
            </form>
            <form action={startOver}>
              {hidden}
              <button className="btn ghost">Use a different email</button>
            </form>
          </div>
          <p className="soft small">
            Already confirmed? <Link href={tabHref("signin")}>Sign in</Link>
          </p>
        </div>
      </main>
    );
  }

  const isNew = mode === "new";
  return (
    <main className="wrap narrow section">
      <div className="block">
        <p className="label">{org ? org.name : "Members"}</p>
        <h1 className="h2">{isNew ? "Create your account" : "Welcome back"}</h1>
        {org && isNew && <p className="soft">You&apos;ll join {org.name} as a member.</p>}
        <p className="soft">
          Your account opens the attendee hub: your schedule, profile, contacts and event details.
        </p>

        <nav className="folder-tabs login-tabs" aria-label="Sign in or create an account">
          <Link href={tabHref("signin")} className={isNew ? "" : "on"} aria-current={isNew ? undefined : "page"}>I have an account</Link>
          <Link href={tabHref("new")} className={isNew ? "on" : ""} aria-current={isNew ? "page" : undefined}>I&apos;m new here</Link>
        </nav>

        {!supabaseConfigured() && (
          <p className="notice">
            Sign in isn&apos;t switched on yet. Add the Supabase keys from the README, then redeploy.
          </p>
        )}
        {error && <p className="notice error" role="alert">{error}</p>}
        {info && <p className="notice" role="status">{info}</p>}

        <form>
          {hidden}
          <button className="btn google" formAction={signInWithGoogle}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            {isNew ? "Sign up with Google" : "Continue with Google"}
          </button>
        </form>

        <p className="divider">or use email</p>

        {isNew ? (
          <form className="form" action={signUp}>
            {hidden}
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Choose a password
              <input name="password" type="password" autoComplete="new-password" minLength={8} required />
              <span className="soft small hint">At least 8 characters.</span>
            </label>
            <p><button className="btn">Create account</button></p>
            <p className="soft small">
              Already have an account? <Link href={tabHref("signin")}>Sign in</Link>
            </p>
          </form>
        ) : (
          <form className="form" action={signIn}>
            {hidden}
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            <p className="small">
              <Link href={`/login/forgot?${new URLSearchParams({ next: goTo }).toString()}`}>Forgot your password?</Link>
            </p>
            <p><button className="btn">Sign in</button></p>
            <p className="soft small">
              New here? <Link href={tabHref("new")}>Create an account</Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
