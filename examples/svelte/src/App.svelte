<script>
  import { onMount } from "svelte";
  import { tour } from "./tour.js";

  onMount(() => {
    tour.resume();
    return tour.destroy;
  });
</script>

<button id="start" onclick={tour.start}>{$tour.active ? "Tour running" : "Take the tour"}</button>
<button id="where" onclick={() => tour.highlight({ target: "#inbox", title: "Right here", content: "Your inbox" })}>Where is my inbox?</button>
<output id="result">{$tour.seen.welcome ?? ""}</output>
<section id="inbox" style="width: 300px; padding: 24px">Inbox</section>
<section id="hours" style="width: 360px; margin: 80px; padding: 24px">Hours</section>
