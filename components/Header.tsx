import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, getUser, supabaseConfigured } from "@/lib/supabase/server";
import { orgFromPath } from "@/lib/slugs";
import LoginLink from "./LoginLink";
import { ModeToggle } from "./ModeSwitch";

/** Pages someone can open before answering the welcome questions. */
const BEFORE_WELCOME = ["/welcome", "/login", "/auth", "/api"];

export default async function Header() {
  const path = (await headers()).get("x-pathname") ?? "/";
  const user = await getUser();
  let name = "";
  // The community shown at the top left: the organization whose page this is,
  // else the one the signed-in person belongs to, else the Community Hub name.
  let orgSlug = orgFromPath(path.split("?")[0]);
  let community: { slug: string; name: string; logo?: string } | null = null;

  if (supabaseConfigured()) {
    const supabase = await createClient();
    if (user) {
      const [{ data: profile, error }, { data: m }] = await Promise.all([
        supabase.from("profiles").select("display_name,region,heard_from,gender").eq("id", user.id).maybeSingle(),
        orgSlug ? Promise.resolve({ data: null }) : supabase.from("org_members").select("organizations(slug)").eq("user_id", user.id).limit(1).maybeSingle(),
      ]);
      // First sign in (or a required question added since): answer the welcome questions before anything else.
      // Skipped when the query fails, for example before the database update has been run.
      if (!error && profile && (!profile.region || !profile.heard_from || !profile.gender)) {
        if (!BEFORE_WELCOME.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`))) {
          redirect(`/welcome?next=${encodeURIComponent(path)}`);
        }
      }
      // Their profile name first, then the name Google gave, then the start of their email.
      const meta = user.user_metadata ?? {};
      const full = (profile?.display_name as string | null) || meta.full_name || meta.name || (user.email ?? "").split("@")[0];
      name = String(full).trim().split(/\s+/)[0] || "there";
      orgSlug ??= (m as unknown as { organizations: { slug: string } | null } | null)?.organizations?.slug ?? null;
    }
    const { data: o } = orgSlug ? await supabase.from("organizations").select("slug,name,theme").eq("slug", orgSlug).maybeSingle() : { data: null };
    if (o) community = { slug: o.slug as string, name: o.name as string, logo: (o.theme as { logo?: string } | null)?.logo };
  }

  return (
    <header className="topbar">
      <div className="wrap topbar-in">
        {community ? (
          <Link href={`/${community.slug}`} className="brand brand-org">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {community.logo && <img src={community.logo} alt="" className="topbar-logo" />}
            <b>{community.name}</b>
          </Link>
        ) : (
          <Link href="/" className="brand">
            Community <span>Hub</span>
          </Link>
        )}
        <nav className="nav">
          {user && <ModeToggle />}
          {user ? (
            <Link href="/hub/profile" className="topbar-hi" title="My profile">Hi, {name}</Link>
          ) : (
            <LoginLink />
          )}
        </nav>
      </div>
    </header>
  );
}
