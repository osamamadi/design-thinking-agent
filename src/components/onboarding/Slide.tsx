import { cx } from "@/components/ui/cx";

export interface SlideProps {
  title: string;
  body: string;
  illustration: React.ReactNode;
  tint: string;
  /** e.g. "שקופית 2 מתוך 6", read by screen readers. */
  positionLabel: string;
  headingId: string;
}

export function Slide({ title, body, illustration, tint, positionLabel, headingId }: SlideProps) {
  return (
    <div className="flex h-full flex-col gap-6 md:flex-row md:items-center md:gap-12">
      <div className={cx("grid aspect-[4/3] place-items-center rounded-xl p-6 md:w-1/2", tint)}>
        {illustration}
      </div>
      <div className="flex flex-col gap-3 md:w-1/2">
        <span className="sr-only">{positionLabel}</span>
        <h2
          id={headingId}
          className="text-3xl font-bold leading-tight tracking-tight text-ink text-balance md:text-4xl"
        >
          {title}
        </h2>
        <p className="max-w-[34ch] text-lg text-muted">{body}</p>
      </div>
    </div>
  );
}
