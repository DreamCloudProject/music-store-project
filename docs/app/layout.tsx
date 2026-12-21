import { Footer, Layout, Navbar } from "nextra-theme-docs";
import { Head } from "nextra/components";
import { getPageMap } from "nextra/page-map";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import "nextra-theme-docs/style.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Music Store Design System",
    template: "%s — Music Store Design System",
  },
  description:
    "Документация дизайн-системы Music Store: принципы, токены, компоненты и сквозные паттерны.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const navbar = (
    <Navbar
      logo={<strong>Music Store DS</strong>}
      projectLink="https://github.com/DreamCloudProject/music-store-project"
    />
  );
  const footer = (
    <Footer>
      Music Store Design System · источник истины: tokens.json и Storybook
    </Footer>
  );

  return (
    <html lang="ru" dir="ltr" suppressHydrationWarning>
      <Head
        color={{
          hue: { light: 271, dark: 271 },
          saturation: { light: 100, dark: 100 },
          lightness: { light: 55, dark: 55 },
        }}
        backgroundColor={{
          light: "rgb(255,255,255)",
          dark: "rgb(24,24,24)",
        }}
        faviconGlyph="M"
      />
      <body>
        <Layout
          navbar={navbar}
          footer={footer}
          pageMap={await getPageMap()}
          docsRepositoryBase="https://github.com/DreamCloudProject/music-store-project/blob/main/docs"
          editLink="Редактировать на GitHub"
          feedback={{
            content: "Оставить обратную связь",
            labels: "documentation",
          }}
          themeSwitch={{
            dark: "Тёмная",
            light: "Светлая",
            system: "Системная",
          }}
          toc={{
            title: "На этой странице",
            backToTop: "Наверх",
          }}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
