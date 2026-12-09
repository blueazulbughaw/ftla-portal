import { NextResponse } from "next/server";
import { loadCard, vcard } from "@/lib/card";
import { supabaseConfigured } from "@/lib/supabase/server";

// Downloads one person's card as a .vcf file. It holds exactly what the viewer can see on the card.
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!supabaseConfigured() || !/^[a-z0-9]{10,64}$/i.test(token)) return new NextResponse("Not found", { status: 404 });
  const { card } = await loadCard(token);
  if (!card) return new NextResponse("Not found", { status: 404 });
  const file = (card.display_name ?? "contact").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "contact";
  return new NextResponse(vcard(card) + "\r\n", {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file}.vcf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
