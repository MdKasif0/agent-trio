import Image from "next/image";

/** Brand mark + wordmark. `eager` for the copy above the fold. */
export default function Logo({ eager = false }: { eager?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-[7px] ring-1 ring-line shadow-card">
        <Image src="/logo.png" alt="" width={28} height={28} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover" />
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">Agent Trio</span>
    </span>
  );
}
