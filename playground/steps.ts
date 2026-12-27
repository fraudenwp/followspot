import type { Step } from "../src/tour.ts";

export const steps = [
  { target: "#create", title: "Start with a shipment", content: "Add the pickup, the drop-off and a date. Everything else can wait." },
  { target: "#avatar", title: "Your account", content: "Notifications and working hours live here." },
  { target: "#late", title: "Catch delays early", content: "Anything running late shows up in this tile first, with the shipments that need a decision from you listed on top." },
  { target: "#reports", title: "Weekly reports", content: "Sent every Monday at eight." },
  { target: "#row-17", title: "Any row opens", content: "Click a shipment to see its route, documents and the driver's last check-in." },
  { target: "#invite", title: "Bring the team in", content: "Dispatchers and drivers only see their own routes." },
] satisfies Step[];
