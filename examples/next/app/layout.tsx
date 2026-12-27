import "followspot/styles.css";
import type { ReactNode } from "react";
import { Tour } from "./tour";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 32, fontFamily: "system-ui", background: "#eef1f4" }}>
        <Tour>{children}</Tour>
      </body>
    </html>
  );
}
