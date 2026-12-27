import assert from "node:assert/strict";
import { test } from "node:test";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { TourChecklist, TourProvider, useTour } from "./vue.ts";

test("the Vue layer renders on a server", async () => {
  const Inner = defineComponent({
    setup() {
      const { total, active } = useTour("welcome");
      return () => h("p", `${total.value} ${active.value}`);
    },
  });
  const steps = [{ title: "One", content: "" }, { title: "Two", content: "" }];
  const app = createSSRApp(() => h(TourProvider, { tours: { welcome: steps }, autoStart: true, remember: true }, () => [
    h(Inner), h(TourChecklist, { title: "List", items: [{ tour: "welcome", label: "Look around" }] }),
  ]));
  const html = await renderToString(app);
  assert.match(html, /<p>2 false<\/p>/);
  assert.match(html, /0 of 1/);
});
