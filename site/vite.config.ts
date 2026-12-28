import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { codeToHtml } from "shiki";
import { defineConfig, runnerImport, type Plugin } from "vite";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
    return html.replace(mark, () => body).replace("<!--toc-->", () => toc.join(""));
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
  build: { rolldownOptions: { input: ["index.html", "docs/index.html", "docs/comparison/index.html", "docs/from-joyride/index.html", "docs/from-shepherd/index.html"].map(file) } },
});
