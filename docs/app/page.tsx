import type { Metadata } from "next";
import { Cards } from "nextra/components";
import { FileTree } from "nextra/components";

import { ButtonLink } from "../components";

export const metadata: Metadata = {
  title: "Дизайн-система Music Store",
};

export default function HomePage() {
  return (
    <>
      <h1>Дизайн-система Music Store</h1>
      <FileTree>
        <FileTree.Folder name="docs" defaultOpen>
          <FileTree.Folder name="content" defaultOpen>
            <FileTree.File name="getting-started.mdx" />
            <FileTree.File name="principles.mdx" />
            <FileTree.File name="architecture.mdx" />
            <FileTree.File name="caching.mdx" />
            <FileTree.Folder name="foundations" defaultOpen>
              <FileTree.File name="tokens.mdx" />
              <FileTree.File name="colors.mdx" />
              <FileTree.File name="typography-spacing.mdx" />
            </FileTree.Folder>
            <FileTree.Folder name="components" defaultOpen>
              <FileTree.File name="index.mdx" />
              <FileTree.File name="button.mdx" />
            </FileTree.Folder>
            <FileTree.File name="patterns.mdx" />
            <FileTree.Folder name="resources">
              <FileTree.File name="releases.mdx" />
            </FileTree.Folder>
          </FileTree.Folder>
          <FileTree.File name="app" />
          <FileTree.File name="components" />
        </FileTree.Folder>
      </FileTree>

      <Cards>
        <Cards.Card title="Начало работы" href="/getting-started" arrow />
        <Cards.Card title="Принципы" href="/principles" arrow />
        <Cards.Card title="Токены" href="/foundations/tokens" arrow />
        <Cards.Card title="Компоненты" href="/components" arrow />
      </Cards>

      <h2>Что уже работает</h2>
      <p>
        Сайт использует Nextra 4 и Next.js 15, собирается как статический
        экспорт и не изменяет Vite-приложение. Полный контракт компонентов,
        Playground и рекомендации остаются в Storybook.
      </p>
      <p>
        <ButtonLink href="/getting-started">
          Перейти к быстрому старту
        </ButtonLink>
      </p>
    </>
  );
}
