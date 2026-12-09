import Notice from "@/components/hub/Notice";
import { setAdminPassword } from "@/app/manage/actions";
import { getUser } from "@/lib/supabase/server";

export const metadata = { title: "Site admin sign-in" };

// The platform account can sign in with its email and a password instead of Google.
export default async function AdminAccount({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const user = await getUser();
  return (
    <form action={setAdminPassword} className="block form narrow-form">
      <h2 className="h3">Sign in with a password</h2>
      <p className="soft small">
        Set a password for <b>{user?.email}</b>. Then you can sign in at /login with this email and password, without Google,
        and open the Site admin at /ch-admin. Google sign-in keeps working too.
      </p>
      <Notice ok={ok} error={error} />
      <input type="text" name="username" autoComplete="username" defaultValue={user?.email ?? ""} hidden readOnly />
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
      <label>Type it again<input name="password2" type="password" autoComplete="new-password" minLength={12} required /></label>
      <span className="soft small hint">At least 12 characters. A password manager can make a strong one for you.</span>
      <p><button className="btn">Save password</button></p>
    </form>
  );
}
