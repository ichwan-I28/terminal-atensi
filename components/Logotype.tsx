/**
 * Inlined, not <img src>'d — an externally-referenced SVG document can't see
 * this page's fonts, and this mark's text needs the real Archivo webface
 * loaded in app/layout.tsx to render as designed (see that file's comment).
 *
 * viewBox is cropped to the actual glyph bounding box (measured from the
 * source PNG at matching 1621x468 dimensions: content spans x 110-1506,
 * y 156-302 — the original asset's viewBox carries ~460px of baked-in
 * "clear space" padding meant for generic brand use, which made the mark
 * render tiny at any nav-bar-scale height). Background rect dropped too —
 * the nav already has its own dark background; stacking a second solid
 * rect on top read as a mismatched box.
 */
export function Logotype({ className }: { className?: string }) {
  return (
    <svg
      viewBox="100 146 1416 166"
      role="img"
      aria-label="atensi.markets"
      className={className}
    >
      <text
        fontFamily="var(--at-font-archivo), Archivo, sans-serif"
        fontWeight={600}
        letterSpacing={3}
        x={104}
        y={300}
        fontSize={200}
        fill="#E8E8E8"
      >
        atensi
      </text>
      <circle cx={720} cy={272.5} r={28} fill="#E2FF00" />
      <text
        fontFamily="var(--at-font-archivo), Archivo, sans-serif"
        fontWeight={600}
        letterSpacing={3}
        x={756}
        y={300}
        fontSize={200}
        fill="#E8E8E8"
      >
        markets
      </text>
    </svg>
  );
}
