"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import { cleanOrgSlug } from "@/lib/slugs";
import { afterSignIn, joinPendingOrg } from "@/lib/join";

function back(message: string, kind: "error" | "info" = "error", formData?: FormData): never {
  // Keep the organization and the page to return to, so a retry still joins the right one.
  const org = formData ? cleanOrgSlug(formData.get("org")) : null;
  const keep = formData ? `&next=${encodeURIComponent(nextPath(formData))}${org ? `&org=${org}` : ""}` : "";
  redirect(`/login?${kind}=${encodeURIComponent(message)}${keep}`);
}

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
}

/** Where to go after signing in: a page on this site, or the hub. */
function nextPath(formData: FormData): string {
  const n = String(formData.get("next") || "");
  return n.startsWith("/") && !n.startsWith("//") ? n : "/hub";
}

function readForm(formData: FormData) {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) back("Enter your email and a password.", "error", formData);
  return { email, password };
}

export async function signIn(formData: FormData) {
  if (!supabaseConfigured()) back("Sign in isn't set up yet.", "error", formData);
  const { email, password } = readForm(formData);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back(error.message, "error", formData);
  // The community from the link they used, or the one they signed up through (even on another device).
  const org = await joinPendingOrg(supabase, data.user, formData.get("org"));
  redirect(afterSignIn(nextPath(formData), org));
}

export async function signUp(formData: FormData) {
  if (!supabaseConfigured()) back("Sign up isn't set up yet.", "error", formData);
  await rememberNext(formData);
  const { email, password } = readForm(formData);
  if (password.length < 8) back("Use a password with at least 8 characters.", "error", formData);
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
  if (error) back(error.message, "error", formData);
  back("Check your email for a link to confirm your account.", "info", formData);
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
  redirect(to.startsWith("/") && !to.startsWith("//") ? to : "/");
}
