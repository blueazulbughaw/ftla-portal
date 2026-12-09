import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import LoginLink from "./LoginLink";

export default async function Header() {
  const user = await getUser();
  return (
    <header className="topbar">
      <div className="wrap topbar-in">
        <Link href="/" className="brand">
          Community <span>Hub</span>
        </Link>
        {/* Signed in, every link lives in the sidebar (admin and hub). */}
        {!user && (
          <nav className="nav">
            {/* Creating an organization is only offered on the main landing page. */}
            <LoginLink />
          </nav>
        )}
      </div>
    </header>
  );
}
