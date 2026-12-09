import type { Metadata } from "next";
import SharedPlanView from "@/components/SharedPlanView";

export const metadata: Metadata = {
  title: "Shared event plan · Agent Trio",
  description: "The day-of schedule and checklist for an event planned by Agent Trio.",
  robots: { index: false },
};

export default function SharedPlanPage() {
  return <SharedPlanView />;
}
