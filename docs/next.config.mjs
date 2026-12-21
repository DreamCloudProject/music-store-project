import nextra from "nextra";

const withNextra = nextra({
  search: {
    codeblocks: true,
  },
  mdxOptions: {
    rehypePlugins: [],
    remarkPlugins: [],
    recmaPlugins: [],
    rehypePrettyCodeOptions: {},
  },
});

export default withNextra({
  output: "export",
  outputFileTracingRoot: import.meta.dirname,
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  trailingSlash: true,
  turbopack: {
    resolveAlias: {
      "next-mdx-import-source-file": "./mdx-components.tsx",
    },
  },
});
