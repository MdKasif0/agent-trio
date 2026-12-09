import type { ReactNode } from "react";

/**
 * Custom line icons in one style (24×24 grid, 1.75 stroke, round caps, currentColor),
 * matching the agent icons. Used instead of emoji so the UI renders the same on every device.
 */
export type IconName =
  | "rain"
  | "caterer"
  | "guests"
  | "power"
  | "scissors"
  | "clock"
  | "phone"
  | "chat"
  | "check"
  | "mic"
  | "share"
  | "copy"
  | "external"
  | "flow"
  | "sparkle"
  | "calendar"
  | "code"
  | "print"
  | "retry"
  | "edit"
  | "close"
  | "github";

const PATHS: Record<IconName, ReactNode> = {
  rain: (
    <>
      <path d="M7 15.5a4.5 4.5 0 1 1 1.2-8.84A5.5 5.5 0 0 1 18.6 8.2 3.75 3.75 0 0 1 17.25 15.5H7Z" />
      <path d="M8.5 18.25 7.75 20.5M12.5 18.25l-.75 2.25M16.5 18.25l-.75 2.25" />
    </>
  ),
  caterer: (
    <>
      <path d="M4 15.5h16" />
      <path d="M5.5 15.5a6.5 6.5 0 0 1 13 0" />
      <path d="M12 9V7.5M10.75 7.5h2.5" />
      <path d="M3.5 19h17" />
      <path d="m4 4 16 16" />
    </>
  ),
  guests: (
    <>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" />
      <path d="M17.5 8.5v5M15 11h5" />
    </>
  ),
  power: <path d="M13 2.75 5.5 13.25H11l-1 8 7.5-10.5H12l1-8Z" />,
  scissors: (
    <>
      <circle cx="6.5" cy="6.5" r="2.75" />
      <circle cx="6.5" cy="17.5" r="2.75" />
      <path d="M8.6 8.4 20 18.5M8.6 15.6 20 5.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="13" r="7.75" />
      <path d="M12 9v4l2.75 1.75" />
      <path d="M9.5 2.75h5M4.5 6l1.75-1.75M19.5 6l-1.75-1.75" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.75" width="11" height="18.5" rx="2.5" />
      <path d="M10.5 18h3" />
    </>
  ),
  chat: (
    <>
      <path d="M20.25 11.5a8.25 8.25 0 0 1-12.1 7.3L3.75 20.25l1.4-4.3A8.25 8.25 0 1 1 20.25 11.5Z" />
      <path d="M8.5 10.5h7M8.5 13.5h4.5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  mic: (
    <>
      <rect x="9" y="2.75" width="6" height="11.5" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.75M9 21.25h6" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.25" />
      <path d="M15.5 8.5V6.25A2.25 2.25 0 0 0 13.25 4h-7A2.25 2.25 0 0 0 4 6.25v7a2.25 2.25 0 0 0 2.25 2.25H8.5" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6M20 4l-8.5 8.5" />
      <path d="M18 13.5v4.25A2.25 2.25 0 0 1 15.75 20h-9.5A2.25 2.25 0 0 1 4 17.75v-9.5A2.25 2.25 0 0 1 6.25 6H10.5" />
    </>
  ),
  flow: (
    <>
      <path d="M3.5 5.5h4c4 0 5 13 9 13h4" />
      <path d="M3.5 12h17M3.5 18.5h4c4 0 5-13 9-13h4" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z" />
      <path d="M18.5 16.5c.25 1.5 1 2.25 2.5 2.5-1.5.25-2.25 1-2.5 2.5-.25-1.5-1-2.25-2.5-2.5 1.5-.25 2.25-1 2.5-2.5Z" />
    </>
  ),
  calendar: <path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4" />,
  code: <path d="m9 8-4 4 4 4M15 8l4 4-4 4" />,
  print: <path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z" />,
  retry: <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  github: (
    <path d="M9 19c-4 1.4-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
  ),
};

export default function Icon({ name, className = "h-4 w-4", strokeWidth = 1.75 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
