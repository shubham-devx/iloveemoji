import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/dashboard";

export const metadata: Metadata = {
  title: "Workspace — iloveemoji",
  description: "Pick up where you left off, or find a new feeling to animate.",
};

export default function DashboardPage() {
  return <Dashboard />;
}
