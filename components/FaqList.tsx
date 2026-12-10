import type { Faq } from "@/lib/faqs";

/** One card of questions; each opens to show its answer. */
export default function FaqList({ title, intro, faqs }: { title: string; intro?: string; faqs: Faq[] }) {
  return (
    <div className="card">
      <h2 className="h3">{title}</h2>
      {intro && <p className="soft small">{intro}</p>}
      <div className="faqs">
        {faqs.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p className="soft">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
