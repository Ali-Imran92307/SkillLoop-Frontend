import "mapbox-gl/dist/mapbox-gl.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./tokens.css";
import "./globals.css";
import { Theme } from "../components/Extras";
export const metadata = {
  title: "SkillLoop · Skill exchange",
  description:
    "Find people to trade skills with and explore your trust network.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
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
        {children}
        <div className="theme-corner">
          <Theme corner />
        </div>
      </body>
    </html>
  );
}
