import { cookies } from "next/headers";
import { MODE_COOKIE, fontHref, themeCss, userMode, type Theme } from "@/lib/themes";

/** Applies an organization's theme to the page it's on. A visitor's own light or dark choice wins. */
export default async function OrgTheme({ theme, addons }: { theme?: Theme | null; addons: string[] }) {
  const custom = addons.includes("custom_branding");
  const chosen = userMode((await cookies()).get(MODE_COOKIE)?.value);
  const css = themeCss(theme, custom, chosen);
  const font = fontHref(theme, custom);
  if (!css && !font) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      {font && <link rel="stylesheet" href={font} />}
      {css && <style>{css}</style>}
    </>
  );
}
