"use client";

import Link from "next/link";
import { HACKATHON_REGISTRATION_URL } from "@/lib/event-links";
import { RevealHeading } from "./RevealHeading";

const HIGHLIGHT_ITEMS = [
  { label: "Tech-Events", href: "/events/technical" },
  { label: "Cultural", href: "/events/cultural" },
  { label: "Esports", href: "/events/esports" },
  {
    label: "Hackathon",
    href: HACKATHON_REGISTRATION_URL,
    external: true,
  },
  { label: "RampWalk", href: "/events/cultural/la-couture-nights" },
  { label: "Conference", href: "/events/cultural/debate" },
  { label: "Ewaste Drive", href: "/ewaste-26" },
];

export function HighlightsSection() {
  return (
    <section className="why" id="highlights">
      <div className="wrap">
        <RevealHeading>Event Highlights</RevealHeading>
        <ul>
          {HIGHLIGHT_ITEMS.map((item) => (
            <li key={item.label}>
              {item.external ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.label}
                </a>
              ) : (
                <Link href={item.href}>{item.label}</Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
