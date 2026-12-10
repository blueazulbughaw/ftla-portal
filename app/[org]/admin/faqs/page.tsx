import FaqList from "@/components/FaqList";
import { ADMIN_FAQS } from "@/lib/faqs";
import { manageContext } from "@/lib/manage";

export const metadata = { title: "Admin FAQs" };

// Questions community admins and leads ask about the Admin hub. Members' questions stay in the Hub Guide.
export default async function AdminFaqsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const { org } = await manageContext(slug);
  return <FaqList title="Admin FAQs" intro={`For ${org.name}'s admins and leads, about the Admin hub.`} faqs={ADMIN_FAQS} />;
}
