import Link from "next/link";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import { hubBasics } from "@/lib/hub-server";
import { DEFAULT_GUIDES } from "@/lib/hub";
import FaqList from "@/components/FaqList";
import { memberFaqs } from "@/lib/faqs";

export const metadata = { title: "Hub Guide" };

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;

  // The guide works for everyone, with or without an event hub.
  const { supabase, home } = await hubBasics("/hub/guide");
  const { data: org } = await supabase.from("organizations").select("*").eq("slug", home.slug).maybeSingle();
  // Video guides show only when the community switches them on in Community Settings.
  const videos = Boolean((org as { show_guide_videos?: boolean } | null)?.show_guide_videos);
  const faqs = !videos || tab === "faqs";
  const faqList = memberFaqs(org?.name ?? home.name, org?.contact_email as string | null | undefined);
  return (
    <>
      <Hero kicker={org?.name ?? home.name} title="Hub Guide." intro={videos ? "Quick videos, helpful answers and tips to get the most from the hub." : "Helpful answers and tips to get the most from the hub."} />
      <div className="hub-body">
        {videos && (
          <nav className="folder-tabs community-tabs" aria-label="Hub guide">
            <Link href="/hub/guide" className={!faqs ? "on" : ""}><Icon name="play" size={18} /> Video guides</Link>
            <Link href="/hub/guide?tab=faqs" className={faqs ? "on" : ""}><Icon name="help" size={18} /> FAQs</Link>
          </nav>
        )}
        {!faqs ? (
          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="h3">Get started with the hub</h2>
                <p className="soft small">Short how-to videos will be added here to help you get ready.</p>
              </div>
              <span className="card-ico"><Icon name="book" /></span>
            </div>
            <div className="grid3">
              {DEFAULT_GUIDES.map((g) => (
                <div key={g.title} className="guide">
                  <div className="thumb">
                    <Icon name={g.icon} size={44} />
                    <span className="play"><Icon name="play" size={14} /></span>
                  </div>
                  <b>{g.title}</b>
                  <p className="soft small">{g.body}</p>
                  {g.videoUrl ? (
                    <a className="cta" href={g.videoUrl} target="_blank" rel="noopener">Watch <Icon name="external" size={14} /></a>
                  ) : (
                    <p className="small label">Video guide coming soon</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="stack">
            <FaqList title="Frequently asked questions" faqs={faqList} />
          </div>
        )}
      </div>
    </>
  );
}

