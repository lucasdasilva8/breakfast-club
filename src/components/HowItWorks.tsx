import Link from "next/link";

const STEPS = [
  {
    n: "1",
    title: "Grab a book",
    body: "Browse the shelf. Bring your own copy — we only host the chat.",
    href: "/search",
    cta: "Browse",
  },
  {
    n: "2",
    title: "Open a chapter",
    body: "Each chapter is its own room. Leave a note where you are.",
    href: "/search",
    cta: "Find a chapter",
  },
  {
    n: "3",
    title: "Keep a shelf",
    body: "Want / reading / finished. Jump back in one tap.",
    href: "/library",
    cta: "My library",
  },
  {
    n: "4",
    title: "Add friends",
    body: "See what they’re reading, cheer a pick, swap captions.",
    href: "/friends",
    cta: "Friends",
  },
] as const;

export function HowItWorks() {
  return (
    <section className="section how-works" id="how-it-works">
      <div className="how-works-head">
        <div>
          <p className="how-works-kicker">The club in four stops</p>
          <h2>How it works</h2>
        </div>
        <p className="how-works-lede">
          Less toolbox, more cafe table — pick a book, talk chapter by chapter,
          keep friends in the loop.
        </p>
      </div>

      <ol className="how-works-track">
        {STEPS.map((step, i) => (
          <li key={step.n} className={`how-step how-step-${i + 1}`}>
            <span className="how-step-num" aria-hidden>
              {step.n}
            </span>
            <div className="how-step-card">
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <Link href={step.href} className="how-step-link">
                {step.cta} →
              </Link>
            </div>
          </li>
        ))}
      </ol>

      <div className="how-works-strip" aria-hidden>
        <span>browse</span>
        <span className="how-works-arrow">→</span>
        <span>chapter note</span>
        <span className="how-works-arrow">→</span>
        <span>shelf</span>
        <span className="how-works-arrow">→</span>
        <span>friends</span>
      </div>
    </section>
  );
}
