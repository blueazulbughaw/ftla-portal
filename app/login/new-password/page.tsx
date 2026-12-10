import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { setNewPassword } from "../actions";

export const metadata = { title: "Choose a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

// The link in the password reset email signs them in and opens this page.
export default async function NewPassword({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { error, done } = await searchParams;
  const user = await getUser();
  if (!user) redirect(`/login/forgot?error=${encodeURIComponent("That reset link has expired. Send yourself a new one.")}`);

  if (done) {
    return (
      <main className="wrap narrow section">
        <div className="block">
          <p className="label">All set</p>
          <h1 className="h2">Your password is changed</h1>
          <p className="soft">You&apos;re signed in as {user.email}. Next time, sign in with your new password.</p>
          <p><Link href="/hub" className="btn">Continue</Link></p>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap narrow section">
      <div className="block">
        <p className="label">Reset your password</p>
        <h1 className="h2">Choose a new password</h1>
        <p className="soft">For {user.email}.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        <form className="form" action={setNewPassword}>
          {/* Lets password managers save the new password to the right account. */}
          <input type="email" name="username" autoComplete="username" defaultValue={user.email ?? ""} hidden readOnly />
          <label>
            New password
            <input name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus />
            <span className="soft small hint">At least 8 characters.</span>
          </label>
          <label>
            Type it again
            <input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <p><button className="btn">Save new password</button></p>
        </form>
      </div>
    </main>
  );
}
