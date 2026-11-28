import { useI18n } from "../i18n/context";
import type { ReactNode } from "react";

const LINKS = {
  verge: {
    href: "https://www.theverge.com/entertainment/1041362/tidal-ai-music-ban",
    label: "The Verge",
  },
  techcrunch: {
    href: "https://techcrunch.com/2026/11/24/tidal-to-ban-and-remove-millions-of-ai-generated-tracks-as-ai-slop-inundates-music-streaming/",
    label: "TechCrunch",
  },
  pitchfork: {
    href: "https://pitchfork.com/story/tidal-bans-ai-songs/",
    label: "Pitchfork",
  },
} as const;

export function PolicyPage() {
  const { m } = useI18n();
  const policy = m.policy;
  return (
    <article className="sheet essay">
      <p className="kicker">{policy.kicker}</p>
      <h1 id="policy-title" tabIndex={-1}>
        {policy.title}
      </h1>
      <p className="dek">{policy.dek}</p>

      <h2>{policy.hRule}</h2>
      <p>{policy.pRule1}</p>
      <p>
        <Rich text={policy.pRule2} />
      </p>
      <p>{policy.pRule3}</p>

      <h2>{policy.hScale}</h2>
      <p>{policy.pScale1}</p>
      <p>{policy.pScale2}</p>

      <h2>{policy.hDecide}</h2>
      <p>{policy.pDecide}</p>

      <h2>{policy.hAppeals}</h2>
      <p>{policy.pAppeals1}</p>
      <p>{policy.pAppeals2}</p>
      <p>{policy.pAppeals3}</p>

      <h2>{policy.hWillNot}</h2>
      <p>{policy.pWillNot1}</p>
      <p>{policy.pWillNot2}</p>

      <h2>{policy.hSources}</h2>
      <ol className="sources">
        <li>
          <a href="https://support.tidal.com/hc/en-us/articles/48031883413521-AI-Policy">
            Tidal Support, “AI Policy”
          </a>
          <span>{policy.srcTidalNote}</span>
        </li>
        <li>
          <a href="https://tidal.com/magazine/article/ai-music-is-banned/1-99745">
            Tidal magazine, “AI Music Is Banned”
          </a>
          <span>{policy.srcMagNote}</span>
        </li>
        <li>
          <a href={LINKS.verge.href}>Emma Roth, “Tidal will start banning AI-generated music next month,” The Verge</a>
          <span>{policy.srcVergeNote}</span>
        </li>
        <li>
          <a href={LINKS.techcrunch.href}>TechCrunch, “Tidal to ban and remove millions of AI-generated tracks…”</a>
          <span>{policy.srcTcNote}</span>
        </li>
        <li>
          <a href={LINKS.pitchfork.href}>Jazz Monroe, “Tidal Bans AI Songs,” Pitchfork</a>
          <span>{policy.srcPfNote}</span>
        </li>
      </ol>
    </article>
  );
}

function Rich({ text }: { text: string }) {
  const parts = text.split(/\{(\w+)\}/g);
  const nodes: ReactNode[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? "";
    if (i % 2 === 1 && part in LINKS) {
      const link = LINKS[part as keyof typeof LINKS];
      nodes.push(
        <a key={i} href={link.href}>
          {link.label}
        </a>,
      );
    } else if (part) {
      nodes.push(<span key={i}>{part}</span>);
    }
  }
  return <>{nodes}</>;
}
