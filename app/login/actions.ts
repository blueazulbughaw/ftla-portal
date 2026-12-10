"use server";

import { safePath } from "@/lib/safe-path";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import { cleanOrgSlug } from "@/lib/slugs";
import { afterSignIn, joinPendingOrg } from "@/lib/join";

/** The two tabs on the sign-in page: "I have an account" (signin) and "I'm new here" (new). */
type Mode = "signin" | "new";

/** Back to the sign-in page with a message, keeping the open tab, the organization and the page to return to. */
function back(message: string, kind: "error" | "info" = "error", formData?: FormData, mode?: Mode): never {
  redirect(loginUrl(formData, { [kind]: message }, mode));
}

/** /login with the organization and page to return to kept, so a retry still joins the right one. */
function loginUrl(formData: FormData | undefined, extra: Record<string, string>, mode?: Mode): string {
  const params = new URLSearchParams(extra);
  if (formData) {
    params.set("next", nextPath(formData));
    const org = cleanOrgSlug(formData.get("org"));
    if (org) params.set("org", org);
  }
  if ((mode ?? formData?.get("mode")) === "new") params.set("mode", "new");
  return `/login?${params.toString()}`;
}

/** Cookie that keeps the email someone just signed up with, for the "Check your inbox" screen and its Resend button. */
const SIGNUP_EMAIL = "signup_email";
/** Cookie that marks a password reset in progress, so a broken reset link explains itself. */
const RESET_FLOW = "auth_flow";

/**
 * Google and email links come back to /auth/confirm, which must match Supabase's allowed
 * redirect URL exactly, so the page to return to is kept in a short-lived cookie instead.
 */
async function rememberNext(formData: FormData) {
  const jar = await cookies();
  const opts = { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax" as const, httpOnly: true };
  jar.set("after_login", nextPath(formData), opts);
  // The organization they signed up through. /auth/confirm makes them a member of it.
  const org = cleanOrgSlug(formData.get("org"));
  if (org) jar.set("join_org", org, opts);
  else jar.delete("join_org");
  jar.delete(RESET_FLOW);
}

/** Where to go after signing in: a page on this site, or the hub. */
function nextPath(formData: FormData): string {
  const n = String(formData.get("next") || "");
  return safePath(n);
}

function readForm(formData: FormData) {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) back("Enter your email and password.", "error", formData);
  return { email, password };
}

export async function signIn(formData: FormData) {
  if (!supabaseConfigured()) back("Sign in isn't set up yet.", "error", formData);
  const { email, password } = readForm(formData);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back(friendly(error.message), "error", formData);
  (await cookies()).delete(RESET_FLOW);
  // The community from the link they used, or the one they signed up through (even on another device).
  const org = await joinPendingOrg(supabase, data.user, formData.get("org"));
  redirect(afterSignIn(nextPath(formData), org));
}

/** Supabase's wording, made plainer for the messages people see most. */
function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Try again, or reset your password.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first. Look for our email in your inbox (or spam folder).";
  return message;
}

export async function signUp(formData: FormData) {
  if (!supabaseConfigured()) back("Sign up isn't set up yet.", "error", formData, "new");
  await rememberNext(formData);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) back("Enter your email and a password.", "error", formData, "new");
  if (password.length < 8) back("Use a password with at least 8 characters.", "error", formData, "new");
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  // The community is also kept on the account, so they still join it if they open the
  // confirmation email on a different phone or computer than the one they signed up on.
  const org = cleanOrgSlug(formData.get("org"));
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/confirm`, ...(org ? { data: { join_org: org } } : {}) },
  });
  if (error) back(error.message, "error", formData, "new");
  // Show the "Check your inbox" screen. The email stays in a short-lived cookie, not the address bar.
  (await cookies()).set(SIGNUP_EMAIL, email, { path: "/", maxAge: 60 * 60, sameSite: "lax", httpOnly: true });
  redirect(loginUrl(formData, { sent: "1" }, "new"));
}

/** The Resend button on the "Check your inbox" screen: sends the confirmation email again. */
export async function resendConfirmation(formData: FormData) {
  if (!supabaseConfigured()) back("Sign up isn't set up yet.", "error", formData, "new");
  const email = (await cookies()).get(SIGNUP_EMAIL)?.value;
  if (!email) back("Please sign up again so we know where to send the email.", "error", formData, "new");
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${origin}/auth/confirm` } });
  const message = error
    ? /rate|seconds|too many/i.test(error.message)
      ? "Please wait a minute before sending another email."
      : error.message
    : "Sent again. It can take a few minutes to arrive.";
  redirect(loginUrl(formData, { sent: "1", [error ? "error" : "info"]: message }, "new"));
}

/** "Use a different email" on the "Check your inbox" screen. */
export async function startOver(formData: FormData) {
  (await cookies()).delete(SIGNUP_EMAIL);
  redirect(loginUrl(formData, {}, "new"));
}

/** Forgot password: emails a link that signs them in and opens the set-a-new-password page. */
export async function sendPasswordReset(formData: FormData) {
  const email = String(formData.get("email") || "").trim();
  const keep = (extra: Record<string, string>) => `/login/forgot?${new URLSearchParams({ ...extra, next: nextPath(formData) })}`;
  if (!supabaseConfigured()) redirect(keep({ error: "Sign in isn't set up yet." }));
  if (!email) redirect(keep({ error: "Enter the email you signed up with." }));
  const jar = await cookies();
  const opts = { path: "/", maxAge: 60 * 60, sameSite: "lax" as const, httpOnly: true };
  // The link comes back to /auth/confirm (the one redirect URL Supabase allows), which then opens this page.
  jar.set("after_login", "/login/new-password", opts);
  jar.set(RESET_FLOW, "recovery", opts);
  jar.delete("join_org");
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm` });
  if (error && /rate|seconds|too many/i.test(error.message)) redirect(keep({ error: "Please wait a minute before asking for another email." }));
  if (error) redirect(keep({ error: error.message }));
  // Same screen whether or not the email has an account, so nobody can use this to check who signed up.
  redirect(keep({ sent: "1" }));
}

/** The set-a-new-password page, opened from the reset email. */
export async function setNewPassword(formData: FormData) {
  const password = String(formData.get("password") || "");
  const again = String(formData.get("confirm") || "");
  const page = (extra: Record<string, string>) => `/login/new-password?${new URLSearchParams(extra)}`;
  if (password.length < 8) redirect(page({ error: "Use a password with at least 8 characters." }));
  if (password !== again) redirect(page({ error: "The two passwords don't match. Try again." }));
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/login/forgot?error=${encodeURIComponent("That reset link has expired. Send yourself a new one.")}`);
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(page({ error: /different from the old/i.test(error.message) ? "Choose a password that's different from your old one." : error.message }));
  (await cookies()).delete(RESET_FLOW);
  redirect(page({ done: "1" }));
}

export async function signInWithGoogle(formData: FormData) {
  if (!supabaseConfigured()) back("Sign in isn't set up yet.", "error", formData);
  await rememberNext(formData);
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Always let people pick which Google account, instead of reusing the last one.
    options: { redirectTo: `${origin}/auth/confirm`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) back(error?.message ?? "Google sign in didn't start. Try again.", "error", formData);
  // Send the person to Google's sign-in page. Google sends them back to /auth/confirm.
  redirect(data.url);
}

/** Signs out, then goes home, or to the page the form names (like back to sign in as someone else). */
export async function signOut(formData?: FormData) {
  if (supabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const to = String(formData?.get("then") ?? "");
  redirect(safePath(to, "/"));
}
