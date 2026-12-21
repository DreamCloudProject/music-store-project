import type { ReactNode } from "react";

import {
  components,
  coreColorSwatches,
  semanticColorSwatches,
  type ComponentEntry,
  type TokenSwatch,
} from "./data";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
};

export function ButtonLink({ href, children }: ButtonLinkProps) {
  return (
    <a className="docs-button-link" href={href}>
      {children}
    </a>
  );
}

type ComponentGridProps = {
  category?: ComponentEntry["category"];
};

const storybookUrl = (
  process.env.NEXT_PUBLIC_STORYBOOK_URL || "http://localhost:6006"
).replace(/\/+$/, "");
const sourceUrl =
  "https://github.com/DreamCloudProject/music-store-project/blob/main";

export function ComponentGrid({ category }: ComponentGridProps) {
  const visibleComponents = category
    ? components.filter((component) => component.category === category)
    : components;

  return (
    <div className="docs-card-grid">
      {visibleComponents.map((component) => (
        <article className="docs-card" key={component.name}>
          <h3>{component.name}</h3>
          <p>{component.description}</p>
          <p>
            <a href={`${storybookUrl}/?path=/docs/${component.storyId}--docs`}>
              Autodocs
            </a>
            {" · "}
            <a
              href={`${storybookUrl}/?path=/story/${component.storyId}--playground`}
            >
              Playground
            </a>
            {" · "}
            <a href={`${sourceUrl}/${component.source}`}>Исходник</a>
          </p>
        </article>
      ))}
    </div>
  );
}

export function TokenSwatches() {
  return (
    <>
      <h3>Core-палитра</h3>
      <div className="docs-token-grid">
        {coreColorSwatches.map((token) => (
          <TokenPreview key={token.variable} token={token} />
        ))}
      </div>
      <h3>Семантические роли</h3>
      <div className="docs-token-grid">
        {semanticColorSwatches.map((token) => (
          <TokenPreview key={token.variable} token={token} />
        ))}
      </div>
    </>
  );
}

function TokenPreview({ token }: { token: TokenSwatch }) {
  return (
    <article className="docs-token">
      <div
        aria-hidden="true"
        className="docs-token-preview"
        style={{ background: `var(${token.variable})` }}
      />
      <div className="docs-token-meta">
        <code>{token.variable}</code>
        <span>{token.name}</span>
        <span>{token.value}</span>
        {token.darkValue ? <span>Тёмная: {token.darkValue}</span> : null}
      </div>
    </article>
  );
}
