import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Tx } from '@/components/Icon';

const ITEMS: [string, string, string, string?][] = [
  ['⚡', 'Faster resolution', 'Reuse proven answers instead of typing from scratch.'],
  ['🎯', 'Consistent quality', 'Every customer gets the same accurate, polite response.'],
  ['🧑‍🎓', 'Easy for new joinees', 'Find the right answer by title, keyword or module, and learn from videos and documents on day one.'],
  ['🏷️', 'Smart organisation', 'Keywords, modules and severity keep every template easy to find.'],
  ['🎬', 'Learn by watching', 'Recorded walkthroughs show each screen and step, so new joinees see how a fix is done before they reply.', 'media'],
  ['📚', 'Guides within reach', 'User manuals, SOPs and sheets sit beside the templates, tagged by module so the source is one click away.', 'media'],
];
const FLOW = ['🎫 Ticket arrives', '🔎 Match keyword', '📄 Pick template', '🎬 Check a video or doc', '✅ Resolved fast'];

export function WhyCard() {
  const ref = useRef<HTMLElement>(null);
  const [anim, setAnim] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || !ref.current) return;
    setAnim(true);
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className={`card why${anim ? ' anim' : ''}${inView ? ' in-view' : ''}`} aria-labelledby="whyh">
      <div className="sh">
        <h2 id="whyh">
          <Tx>💡 How templates help your support team</Tx>
        </h2>
        <span className="mut">Ready-made, keyword-tagged answers, backed by training videos and documents, for a fast, consistent reply on every ticket.</span>
      </div>
      <div className="wgrid">
        {ITEMS.map(([icon, title, text, extra], i) => (
          <div key={title} className={`w${extra ? ` ${extra}` : ''}`} style={{ '--d': `${(i + 1) / 10}s` } as CSSProperties}>
            <span className="wi">
              <Tx>{icon}</Tx>
            </span>
            <b>{title}</b>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <div className="flow" aria-hidden="true">
        {/* Flat children: the CSS staggers the glow with .fs:nth-child(3/5/7). */}
        {FLOW.flatMap((s, i) => [
          ...(i > 0 ? [<i key={`a${i}`}>→</i>] : []),
          <span key={s} className="fs">
            <Tx>{s}</Tx>
          </span>,
        ])}
      </div>
    </section>
  );
}
