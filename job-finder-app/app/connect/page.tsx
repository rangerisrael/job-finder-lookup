import type { Metadata } from "next";
import { ConnectClaude } from "@/components/ConnectClaude";

export const metadata: Metadata = { title: "Connect to Claude" };

export default function Page() {
  return <ConnectClaude />;
}
