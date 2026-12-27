export const dynamic = "force-dynamic";

export default async function Reports() {
  await new Promise((resolve) => setTimeout(resolve, 400)); // A slow page, so the tour has to wait.
  return (
    <section id="weekly" style={{ marginTop: 900, width: 420, padding: 24, borderRadius: 24, background: "#fff" }}>
      <h1>Weekly report</h1>
      <p>Sent every Monday</p>
    </section>
  );
}
