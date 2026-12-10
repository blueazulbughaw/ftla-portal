import Link from "next/link";
import { safePath } from "@/lib/safe-path";
import { sendPasswordReset } from "../actions";

export const metadata = { title: "Reset your password", robots: { index: false } };

// "Forgot your password?" on the sign-in page opens this. We email a link that lets them choose a new one.
export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; next?: string }> }) {
  const { error, sent, next } = await searchParams;
  const goTo = safePath(next);
  const signInHref = `/login?${new URLSearchParams({ next: goTo }).toString()}`;

  if (sent) {
    return (
      <main className="wrap narrow section">
        <div className="block">
          <p className="label">Reset your password</p>
          <h1 className="h2">Check your inbox</h1>
          <p>If that email has an account, we sent it a link to choose a new password.</p>
          <p className="soft">
            Open the link on this same phone or computer. Don&apos;t see it after a few minutes? Check your spam or promotions folder.
          </p>
          <div className="row">
            <Link href={`/login/forgot?${new URLSearchParams({ next: goTo }).toString()}`} className="btn ghost">Send it again</Link>
            <Link href={signInHref} className="btn">Back to sign in</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap narrow section">
      <div className="block">
        <p className="label">Reset your password</p>
        <h1 className="h2">Forgot your password?</h1>
        <p className="soft">Enter the email you signed up with. We&apos;ll send you a link to choose a new password.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        <form className="form" action={sendPasswordReset}>
          <input type="hidden" name="next" value={goTo} />
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required autoFocus />
          </label>
          <p><button className="btn">Email me a reset link</button></p>
          <p className="soft small">
            Remembered it? <Link href={signInHref}>Sign in</Link>. Signed up with Google? Use &ldquo;Continue with Google&rdquo; instead.
          </p>
        </form>
      </div>
    </main>
  );
}
