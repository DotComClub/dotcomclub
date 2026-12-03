import { createMetadata } from "@/lib/metadata";
import { Metadata } from "next";
import { EventsReveal } from "@/components/cyberstrike/EventsReveal";

export const metadata: Metadata = createMetadata({
  title: "Events — Cyberstrike 26",
  description:
    "Twenty events across four channels, including Cyberstrike 2026's Root Probe hackathon.",
  keywords: [
    "Cyberstrike 2026",
    "Events",
    "E-Sports",
    "Technical",
    "Cultural",
    "Dot Com Club",
    "Jai Hind College",
  ],
});

export default function EventsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <EventsReveal />
      {children}
    </>
  );
}
