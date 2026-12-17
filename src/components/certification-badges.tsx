function Seal() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true" focusable="false">
      <circle cx="17" cy="17" r="15.5" stroke="#7a5f2e" strokeWidth="1" />
      <circle cx="17" cy="17" r="11.5" stroke="#7a5f2e" strokeWidth="0.8" strokeDasharray="1.2 2.2" />
      <path d="M11.5 17.5l4 4 7-8" stroke="#7a5f2e" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Purity and certification badges. The gold purity is the figure the official product page
 * publishes. The BIS hallmark and IGI certificate marks are placeholders in the concept: they show
 * where each piece's hallmark and certificate number will be wired in from the inventory record.
 */
export function CertificationBadges({ purity, withStones }: { purity?: string; withStones: boolean }) {
  const items = [
    { title: "BIS hallmark", note: purity ? `${purity} gold` : "Gold purity" },
    ...(withStones ? [{ title: "IGI certificate", note: "Diamond grading" }] : []),
  ];
  return (
    <div data-placeholder="certification" className="flex flex-wrap gap-x-8 gap-y-4">
      {items.map((item) => (
        <div key={item.title} className="flex items-center gap-3">
          <Seal />
          <div className="leading-tight">
            <p className="text-[0.9375rem] font-semibold text-obsidian">{item.title}</p>
            <p className="num text-[0.8125rem] text-stone">{item.note}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
