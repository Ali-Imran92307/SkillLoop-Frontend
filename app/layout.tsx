import "mapbox-gl/dist/mapbox-gl.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./tokens.css";
import "./globals.css";
import { SecondaryHeader } from "../components/Extras";
import { connection } from "next/server";
import { MapToken } from "../lib/mapbox";
export const metadata = {
  title: "SkillLoop · Skill exchange",
  description:
    "Find people to trade skills with and explore your trust network.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.SKILLLOOP_STANDALONE === "1") await connection();
  const publicToken = process.env.MAPBOX_PUBLIC_TOKEN?.trim();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.bsTheme=localStorage.getItem('skillloop-theme')||'light'}catch{}",
          }}
        />
      </head>
      <body>
        <MapToken
          value={publicToken?.startsWith("pk.") ? publicToken : undefined}
        >
          <SecondaryHeader />
          {children}
        </MapToken>
      </body>
    </html>
  );
}
