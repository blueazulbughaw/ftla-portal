// One look for every list of people: the homepage Team, an event's team, speakers, mentors and judges.
// Each card shows a photo (or initials), the name and the title; it opens the person's profile card
// when they have one, or their own link otherwise.

export type PersonCard = {
  name: string;
  role?: string | null;
  avatar?: string | null;
  /** share_token: opens /c/<token>, the profile card with only what they chose to share. */
  token?: string | null;
  /** A link typed by hand, used when there is no profile card. */
  url?: string | null;
  /** A short line under the title, such as a speaker's bio. */
  note?: string | null;
};

/** What the database knows about a member: photo, title and profile card. */
export type MemberCard = { name: string; title: string | null; avatar: string | null; share_token: string | null };

const initials = (name: string): string =>
  name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Fills in photo, profile card and (when missing) title from the matching member, by name. */
export function withMemberCards(people: PersonCard[], members: MemberCard[] | null | undefined): PersonCard[] {
  if (!members?.length) return people;
  const byName = new Map(members.map((m) => [m.name.trim().toLowerCase(), m]));
  return people.map((p) => {
    const m = byName.get(p.name.trim().toLowerCase());
    return m ? { ...p, role: p.role || m.title, avatar: p.avatar ?? m.avatar, token: p.token ?? m.share_token } : p;
  });
}

export default function PersonCards({ people, className }: { people: PersonCard[]; className?: string }) {
  if (!people.length) return null;
  return (
    <ul className={className ? `leaders ${className}` : "leaders"}>
      {people.map((p, i) => {
        const inner = (
          <>
            {p.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.avatar} alt="" className="leader-photo" width={64} height={64} loading="lazy" />
            ) : (
              <span className="leader-photo leader-initials" aria-hidden="true">{initials(p.name)}</span>
            )}
            <b>{p.name}</b>
            {p.role && <span className="soft small">{p.role}</span>}
            {p.note && <span className="soft small leader-note">{p.note}</span>}
          </>
        );
        // Only web links: a typed link never runs script.
        const web = p.url && /^https?:\/\//i.test(p.url) ? p.url : null;
        const href = p.token ? `/c/${p.token}` : web;
        const external = !p.token && !!web;
        return (
          <li key={`${p.name}-${i}`}>
            {href ? (
              <a href={href} className="leader-card" {...(external ? { target: "_blank", rel: "noopener" } : {})}>{inner}</a>
            ) : (
              <div className="leader-card">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
