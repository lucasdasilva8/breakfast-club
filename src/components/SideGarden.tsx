/** Decorative side plants — fills wide empty margins with a cozy game vibe. */

function LeafCluster({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M58 20c-2 48-6 96-4 144 2 42 8 84 6 126"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        className="plant-stem"
      />
      <ellipse
        cx="42"
        cy="70"
        rx="22"
        ry="12"
        transform="rotate(-35 42 70)"
        className="plant-leaf plant-leaf-a"
      />
      <ellipse
        cx="78"
        cy="110"
        rx="26"
        ry="13"
        transform="rotate(28 78 110)"
        className="plant-leaf plant-leaf-b"
      />
      <ellipse
        cx="36"
        cy="160"
        rx="24"
        ry="12"
        transform="rotate(-40 36 160)"
        className="plant-leaf plant-leaf-c"
      />
      <ellipse
        cx="82"
        cy="205"
        rx="28"
        ry="14"
        transform="rotate(32 82 205)"
        className="plant-leaf plant-leaf-a"
      />
      <ellipse
        cx="40"
        cy="255"
        rx="25"
        ry="12"
        transform="rotate(-30 40 255)"
        className="plant-leaf plant-leaf-b"
      />
      <ellipse
        cx="76"
        cy="305"
        rx="27"
        ry="13"
        transform="rotate(36 76 305)"
        className="plant-leaf plant-leaf-c"
      />
      <ellipse
        cx="44"
        cy="350"
        rx="23"
        ry="11"
        transform="rotate(-25 44 350)"
        className="plant-leaf plant-leaf-a"
      />
      <circle cx="62" cy="390" r="7" className="plant-bloom" />
      <circle cx="52" cy="398" r="5" className="plant-bloom plant-bloom-soft" />
      <circle cx="72" cy="396" r="4.5" className="plant-bloom plant-bloom-soft" />
    </svg>
  );
}

function PotPlant({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <ellipse cx="50" cy="38" rx="18" ry="28" className="plant-leaf plant-leaf-b" />
      <ellipse
        cx="32"
        cy="48"
        rx="14"
        ry="24"
        transform="rotate(-28 32 48)"
        className="plant-leaf plant-leaf-a"
      />
      <ellipse
        cx="68"
        cy="48"
        rx="14"
        ry="24"
        transform="rotate(28 68 48)"
        className="plant-leaf plant-leaf-c"
      />
      <path
        d="M28 78h44l-6 42c-1 8-8 14-16 14h0c-8 0-15-6-16-14l-6-42z"
        className="plant-pot"
      />
      <rect x="24" y="72" width="52" height="10" rx="2" className="plant-pot-rim" />
      <circle cx="50" cy="28" r="5" className="plant-bloom" />
    </svg>
  );
}

export function SideGarden() {
  return (
    <>
      <aside className="side-garden side-garden-left" aria-hidden>
        <LeafCluster className="side-vine side-vine-tall" />
        <PotPlant className="side-pot side-pot-mid" />
        <LeafCluster className="side-vine side-vine-low" />
      </aside>
      <aside className="side-garden side-garden-right" aria-hidden>
        <LeafCluster className="side-vine side-vine-tall mirror" />
        <PotPlant className="side-pot side-pot-high" />
        <LeafCluster className="side-vine side-vine-low mirror" />
      </aside>
    </>
  );
}
