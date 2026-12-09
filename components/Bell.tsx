import Link from "next/link";
import Icon from "@/components/Icon";

/** The bell in the top bar, with how many notifications are unread. */
export default function Bell({ unread }: { unread: number }) {
  const label = unread ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <Link href="/hub/notifications" className="bell" aria-label={label} title={label}>
      <Icon name="bell" size={22} />
      {unread > 0 && <span className="bell-badge" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );
}
