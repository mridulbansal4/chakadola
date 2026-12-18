import { PillLink } from "@/components/ui/Pill";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-[40px] tracking-[-0.025em]">Page not found</h1>
      <PillLink href="/" tone="primary">Back to live mesh</PillLink>
    </div>
  );
}
