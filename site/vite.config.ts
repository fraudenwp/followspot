import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { codeToHtml } from "shiki";
import { defineConfig, type Plugin } from "vite";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Writes docs/guide.md into the docs page at build time, so that page needs no script.
const guide: Plugin = {
  name: "guide",
  configureServer: (server) => void server.watcher.add(file("../docs/guide.md")),
  async transformIndexHtml(html) {
    if (!html.includes("<!--guide-->")) return html;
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
          const row = (cells: typeof token.header) => `<dt>${this.parser.parseInline(cells[0]!.tokens)}</dt><dd>${this.parser.parseInline(cells[1]!.tokens)}</dd>`;
          return `<dl>${token.rows.map(row).join("")}</dl>`;
        },
      },
    });
    const body = await marked.parse(readFileSync(file("../docs/guide.md"), "utf8"));
    return html.replace("<!--guide-->", () => body).replace("<!--toc-->", () => toc.join(""));
  },
};

export default defineConfig({
  // Relative paths, so the build works on a subpath such as GitHub Pages.
  base: "./",
  plugins: [guide],
  build: { rolldownOptions: { input: [file("index.html"), file("docs/index.html")] } },
});
