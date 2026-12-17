import type { ReactNode } from 'react';

/** Editorial section heading: a mono index line, a display title and an optional lead. */
export function SectionHeading({
  index,
  label,
  title,
  description,
}: {
  index: string;
  label: string;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="grid gap-6 border-t border-[#0B0D12] pt-6 md:grid-cols-[200px_1fr]">
      <p className="font-mono text-xs text-[#525866]">
        {index} <span className="text-[#9aa0ab]">/</span> {label}
      </p>
      <div className="max-w-3xl">
        <h2 className="tracking-display text-[2rem] font-semibold leading-[1.08] sm:text-[2.75rem]">{title}</h2>
        {description && <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[#525866]">{description}</p>}
      </div>
    </div>
  );
}
