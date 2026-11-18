import { Link } from 'react-router-dom';
import { tn } from '@/lib/text';

interface Props {
  templates: number;
  videos: number;
  documents: number;
}

export function Hero({ templates, videos, documents }: Props) {
  return (
    <header className="hero" id="top">
      <div className="wrap">
        <div className="top">
          <div className="brand">
            <span className="logo">
              <img src="/logo.png" alt="PSG logo" width={252} height={140} />
            </span>
            <div className="bt">
              <h1>
                Customer Support Templates <span className="h1s">| Search &amp; Share Replies</span>
              </h1>
              <p>
                Find the right reply in seconds from searchable templates, then learn the product with recorded training videos
                and reference documents, all in one place for your support team.
              </p>
            </div>
          </div>
          <div className="hact" role="group" aria-label="Library summary">
            <div className="hcount">
              <b id="hcnt">{templates}</b>
              <span id="hlbl">{tn(templates)}</span>
            </div>
            <Link className="hcount hc-link" to="/videos">
              <b id="hcV">{videos}</b>
              <span>Videos</span>
            </Link>
            <Link className="hcount hc-link" to="/documents">
              <b id="hcD">{documents}</b>
              <span>Documents</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
