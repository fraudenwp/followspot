<script>
  let { step, tour, index, total } = $props();
</script>

<div style="padding: 20px">
  <h3>{step.title}</h3>
  <p>{index + 1} / {total}</p>
  <button onclick={tour.next}>Go on</button> <button onclick={tour.skip}>Enough</button>
</div>
