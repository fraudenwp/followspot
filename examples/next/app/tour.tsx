"use client";

import { TourProvider, useTour, type TourStep } from "followspot";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

const steps: TourStep[] = [
  { route: "/", target: "#orders", title: "Your orders", content: <>New ones land here <b>first</b>.</> },
  { route: "/reports", target: "#weekly", title: "Weekly report", content: "The tour followed you to another page." },
];

function Nav() {
  const { start } = useTour();
  return (
    <nav style={{ display: "flex", gap: 16, marginBottom: 32 }}>
      <Link href="/">Home</Link>
      <Link href="/reports">Reports</Link>
      <button id="start" onClick={start}>Take the tour</button>
    </nav>
  );
}

export function Tour({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <TourProvider steps={steps} navigate={router.push}>
      <Nav />
      {children}
    </TourProvider>
  );
}
