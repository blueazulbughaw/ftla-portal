import { safePath } from "@/lib/safe-path";
import { NextResponse, type NextRequest } from "next/server";
import { createClient, getUser } from "@/lib/supabase/server";

// Opening a notification: marks it read, then goes to the page it's about (a page on this site only).
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!(await getUser())) return NextResponse.redirect(new URL("/login?next=/hub/notifications", request.url));
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).select("link").maybeSingle();
  const link = (data?.link as string | null) ?? "/hub/notifications";
  const safe = safePath(link, "/hub/notifications");
  return NextResponse.redirect(new URL(safe, request.url));
}
