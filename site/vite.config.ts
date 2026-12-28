import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { codeToHtml } from "shiki";
import { defineConfig, runnerImport, type Plugin } from "vite";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const site = "https://followspot.omeryahyadiri.com/";
/** The pages of the guide by their file in docs, and what links to them say. */
const pages: Record<string, string> = {
  guide: "Guide for React",
  nextjs: "Next.js",
  vue: "Vue",
  svelte: "Svelte",
  comparison: "Compared with other libraries",
  "from-joyride": "Moving from React Joyride",
  "from-shepherd": "Moving from Shepherd.js",
};
const folder = (name: string) => (name === "guide" ? "docs/" : `docs/${name}/`);

/** What search engines and link previews want to know, from the title and description that are there. */
const about = (html: string, name: string) => {
  const title = html.match(/<title>(.+?)<\/title>/)![1]!;
  const description = html.match(/name="description" content="(.+?)"/)![1]!;
  const trail = [["followspot", ""], ["Guide", "docs/"], ...(name === "guide" ? [] : [[pages[name]!, folder(name)]])];
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: site + path })),
  };
  return `<meta property="og:type" content="article" />
    <meta property="og:site_name" content="followspot" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${site}${folder(name)}" />
    <meta property="og:image" content="${site}og.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${JSON.stringify(crumbs)}</script>
  </head>`;
};

// Writes a guide from docs into its page at build time, so that page needs no script.
const guide: Plugin = {
  name: "guide",
  configureServer: (server) => void server.watcher.add(file("../docs")),
  async transformIndexHtml(html) {
    const [mark, name] = html.match(/<!--guide:(.+?)-->/) ?? [];
    if (!mark) return html;
    const toc: string[] = [];
    const marked = new Marked({
      async: true,
      async walkTokens(token) {
        if (token.type !== "code") return;
        const text = await codeToHtml(token.text, { lang: token.lang || "text", theme: "tokyo-night", colorReplacements: { "#51597d": "#9aa0cc" } });
        Object.assign(token, { type: "html", block: true, text });
      },
      renderer: {
        heading({ tokens, depth, text }) {
          const inner = this.parser.parseInline(tokens);
          if (depth !== 2) return `<h${depth}>${inner}</h${depth}>`;
          // The same ids as GitHub, so links in the guide work in both places.
          const id = text.toLowerCase().replace(/[^\w\- ]/g, "").replaceAll(" ", "-");
          toc.push(`<a href="#${id}">${inner}</a>`);
          return `<h2 id="${id}"><a href="#${id}">${inner}</a></h2>`;
        },
        table(token) {
          if (token.header.length > 2) {
            const line = (cells: typeof token.header, tag: string) => `<tr>${cells.map((c) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join("")}</tr>`;
            return `<div class="wide" tabindex="0" role="region" aria-label="Table"><table><thead>${line(token.header, "th")}</thead><tbody>${token.rows.map((r) => line(r, "td")).join("")}</tbody></table></div>`;
          }
          const row = (cells: typeof token.header) => `<dt>${this.parser.parseInline(cells[0]!.tokens)}</dt><dd>${this.parser.parseInline(cells[1]!.tokens)}</dd>`;
          return `<dl>${token.rows.map(row).join("")}</dl>`;
        },
      },
    });
    const body = await marked.parse(readFileSync(file(`../docs/${name}.md`), "utf8"));
    const up = name === "guide" ? "../" : "../../";
    const others = Object.keys(pages).filter((other) => other !== name).map((other) => `<a href="${up}${folder(other)}">${pages[other]}</a>`);
    return html
      .replace("</head>", () => about(html, name!))
      .replace(mark, () => body)
      .replace("<!--toc-->", () => toc.join(""))
      .replace("</main>", () => `</main>\n    <footer>${others.join("")}</footer>`);
  },
};

// Puts the text of the home page into its HTML, for readers that run no script.
const prerender: Plugin = {
  name: "prerender",
  apply: "build",
  async transformIndexHtml(html) {
    if (!html.includes("<!--app-->")) return html;
    const { module } = await runnerImport<typeof import("./src/app.tsx")>(file("./src/app.tsx"));
    const page = renderToString(createElement(module.App));
    return html.replace("<!--app-->", () => page);
  },
};

// The guides as plain Markdown, one by one and all in one file.
const plain: Plugin = {
  name: "plain",
  apply: "build",
  generateBundle() {
    const names = readdirSync(file("../docs")).sort((a, b) => +(b === "guide.md") - +(a === "guide.md") || a.localeCompare(b));
    const texts = names.map((name) => readFileSync(file(`../docs/${name}`), "utf8"));
    names.forEach((name, i) => this.emitFile({ type: "asset", fileName: `docs/${name}`, source: texts[i]! }));
    this.emitFile({ type: "asset", fileName: "llms-full.txt", source: texts.join("\n---\n\n") });
  },
};

export default defineConfig({
  // Relative paths, so the build works on a subpath such as GitHub Pages.
  base: "./",
  plugins: [guide, prerender, plain],
  build: { rolldownOptions: { input: ["index.html", ...Object.keys(pages).map((name) => `${folder(name)}index.html`)].map(file) } },
});
