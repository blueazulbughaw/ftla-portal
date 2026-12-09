import Link from "next/link";
import QRCode from "qrcode";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import PhotoCropper from "@/components/hub/PhotoCropper";
import Avatar from "@/components/hub/Avatar";
import Notice, { SetupNotice } from "@/components/hub/Notice";
import { saveProfile } from "../actions";
import { hubContext, displayName } from "@/lib/hub-server";
import { siteOrigin } from "@/lib/site";
import { signupOptions } from "@/lib/signup";
import SignupFields from "@/components/SignupFields";
import ServeFields from "@/components/ServeFields";
import FolderTabs from "@/components/FolderTabs";
import { GENDERS } from "@/lib/gender";

export const metadata = { title: "My profile" };

/** The choices, plus their current answer if an admin has since removed it from the list. */

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user, profile, needsSetup } = await hubContext("/hub/profile");
  const options = await signupOptions(supabase);
  const name = displayName(profile, user.email);
  const photo = profile?.avatar_url ?? (user.user_metadata?.avatar_url as string | undefined) ?? null;
  const shareUrl = profile ? `${await siteOrigin()}/c/${profile.share_token}` : "";
  const qr = shareUrl ? await QRCode.toString(shareUrl, { type: "svg", margin: 1, color: { dark: "#16160c", light: "#ffffff" } }) : "";

  const p = (profile ?? {}) as { gender?: string | null; work?: string[] | null; serve?: string[] | null; contact_to_volunteer?: boolean | null; signup_answers?: Record<string, string | string[]> | null };

  const toggles = [
    { key: "share_name", label: "Name", value: name, on: profile?.share_name ?? true },
    { key: "share_photo", label: "Photo", value: "Your profile photo", on: profile?.share_photo ?? true },
    { key: "share_email", label: "Email", value: profile?.contact_email || "Add a contact email", on: profile?.share_email ?? false },
    { key: "share_phone", label: "Phone", value: profile?.phone || "Add a phone number", on: profile?.share_phone ?? false },
    { key: "share_linkedin", label: "LinkedIn", value: profile?.linkedin_url || "Add your LinkedIn", on: profile?.share_linkedin ?? true },
    { key: "share_website", label: "Website", value: profile?.website_url || "Add a website", on: profile?.share_website ?? true },
  ];

  return (
    <>
      <Hero
        kicker="Your profile"
        title="Share what you choose."
        intro="Your contact card is opt-in, field by field. Only the details you switch on appear when someone scans your code."
      />
      <div className="hub-body">
        {needsSetup && <SetupNotice />}
        <Notice ok={ok} error={error} />
        {/* One form across all tabs: Save profile saves every tab. */}
        <form action={saveProfile} className="profile-form" data-warn-unsaved>
          <FolderTabs
            storageKey="profile-tab"
            tabs={[
              {
                id: "about",
                label: "About me",
                content: (
                  <>
                    <section className="card form-card">
                    <h3 className="card-title">Your photo</h3>
                    <div className="callout">
                      <Avatar name={name} url={photo} size={72} />
                      <div className="photo-field">
                        <b>Profile photo</b>
                        <span className="soft small">Choose a new photo, up to 5 MB, then crop it. Only shared when your photo switch is on.</span>
                        <PhotoCropper />
                      </div>
                    </div>
                    </section>
                    <section className="card form-card">
                    <h3 className="card-title">Name and contact</h3>
                    <div className="form two">
                      <label>Display name<input name="display_name" defaultValue={profile?.display_name ?? name} maxLength={80} /></label>
                      <label>
                        Account email
                        <input value={user.email ?? ""} readOnly disabled />
                        <span className="soft small hint">Your sign-in address isn&apos;t shared with attendees.</span>
                      </label>
                      <label>Contact email<input name="contact_email" type="email" defaultValue={profile?.contact_email ?? ""} /></label>
                      <label>Phone<input name="phone" type="tel" placeholder="+1 (555) 000-0000" defaultValue={profile?.phone ?? ""} /></label>
                      <label>LinkedIn URL<input name="linkedin_url" placeholder="https://linkedin.com/in/you" defaultValue={profile?.linkedin_url ?? ""} /></label>
                      <label>Website URL<input name="website_url" placeholder="https://" defaultValue={profile?.website_url ?? ""} /></label>
                    </div>
                    </section>
                    <section className="card form-card">
                    <h3 className="card-title">About you</h3>
                    <div className="form two">
                      <SignupFields options={options} values={profile ?? {}} only={["region"]} custom={false} required={false} />
                      <label>
                        Are you male or female?
                        <select name="gender" required defaultValue={p.gender ?? ""}>
                          <option value="" disabled>Choose one</option>
                          {GENDERS.map((g) => <option key={g}>{g}</option>)}
                        </select>
                        <span className="soft small hint">Required, for demographics. Only your community&apos;s team sees it, never other members.</span>
                      </label>
                    </div>
                    <div className="form">
                      <label>Headline<input name="headline" maxLength={120} placeholder="Product designer at a nonprofit" defaultValue={profile?.headline ?? ""} /></label>
                      <label>Skills<input name="skills" maxLength={300} placeholder="React, UX research, fundraising" defaultValue={(profile?.skills ?? []).join(", ")} /><span className="soft small hint">Separate with commas.</span></label>
                      <label>Interests<input name="interests" maxLength={300} placeholder="AI and faith, church tech, mentoring" defaultValue={(profile?.interests ?? []).join(", ")} /><span className="soft small hint">Separate with commas.</span></label>
                    </div>
                    </section>
                  </>
                ),
              },
              {
                id: "community",
                label: "Involvement",
                content: (
                  <>
                    <p className="soft small">How you found us, what you do and how you would like to help. Your community&apos;s team sees these answers.</p>
                    <section className="card form-card">
                    <h3 className="card-title">How you found us and what you do</h3>
                    <div className="form two">
                      <SignupFields options={options} values={{ heard_from: profile?.heard_from, work: p.work }} only={["heard_from", "work"]} custom={false} required={false} />
                    </div>
                    {options.custom.length > 0 && (
                      <div className="form">
                        <SignupFields options={options} values={{}} answers={p.signup_answers ?? {}} only={[]} />
                      </div>
                    )}
                    </section>
                    <section className="card form-card">
                    <h3 className="card-title">How you would like to help</h3>
                    <ServeFields serve={p.serve ?? []} contact={Boolean(p.contact_to_volunteer)} />
                    </section>
                  </>
                ),
              },
              {
                id: "settings",
                label: "Profile settings",
                content: (
                  <div className="profile-settings">
                    <div className="card form-card">
                      <div>
                        <h3 className="h3">What your card shows</h3>
                        <p className="soft small">Turn on only the details you want on your share card. Your headline, skills and interests always show.</p>
                      </div>
                      <ul className="toggles">
                        {toggles.map((t) => (
                          <li key={t.key}>
                            <b>{t.label}</b>
                            <span className="soft small">{t.value}</span>
                            <label className="switch">
                              <input type="checkbox" name={t.key} defaultChecked={t.on} aria-label={`Share ${t.label}`} />
                              <span />
                            </label>
                          </li>
                        ))}
                      </ul>
                      <label className="inline"><input type="checkbox" name="in_directory" defaultChecked={profile?.in_directory ?? false} /> List me in the member directory</label>
                    </div>
                    <div className="qr-card">
                      <h3 className="h3">Your share QR</h3>
                      <p className="soft small">Let someone scan this to see your card and save it.</p>
                      {qr ? (
                        <>
                          <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
                          <p className="soft small center">Only the details you&apos;ve switched on will be shown.</p>
                          <code className="share-url">{shareUrl}</code>
                          <Link className="cta center" href={`/c/${profile!.share_token}`}>Preview share card <Icon name="arrow" size={14} /></Link>
                        </>
                      ) : (
                        <p className="soft">Your QR code appears once the database is set up.</p>
                      )}
                    </div>
                  </div>
                ),
              },
            ]}
          />
          <p className="profile-save"><button className="btn" disabled={needsSetup}>Save profile</button></p>
        </form>
      </div>
    </>
  );
}
