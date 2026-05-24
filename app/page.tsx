import Link from "next/link";

export default function HomePage() {
  return (
    <section className="home-grid">
      <div>
        <p className="eyebrow">Full Stack Internship Assignment</p>
        <h1>Prowider Mini Lead Distribution</h1>
        <p className="intro">
          Customer leads are saved, assigned to exactly three eligible providers,
          and reflected in the provider dashboard from real database data.
        </p>
        <div className="action-row">
          <Link className="button primary" href="/request-service">
            Create lead
          </Link>
          <Link className="button secondary" href="/dashboard">
            View dashboard
          </Link>
        </div>
      </div>
      <div className="system-panel" aria-label="System checks">
        <div>
          <span>Duplicate rule</span>
          <strong>DB unique key</strong>
        </div>
        <div>
          <span>Fair allocation</span>
          <strong>Persistent round-robin</strong>
        </div>
        <div>
          <span>Concurrency</span>
          <strong>Serializable transactions</strong>
        </div>
        <div>
          <span>Realtime</span>
          <strong>Polling dashboard</strong>
        </div>
      </div>
    </section>
  );
}
