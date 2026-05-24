"use client";

import { useState } from "react";

type ToolResult = {
  title: string;
  body: string;
};

export default function TestToolsPage() {
  const [busy, setBusy] = useState("");
  const [results, setResults] = useState<ToolResult[]>([]);

  function addResult(title: string, body: unknown) {
    setResults((current) => [
      {
        title,
        body: typeof body === "string" ? body : JSON.stringify(body, null, 2)
      },
      ...current
    ]);
  }

  async function resetQuota() {
    setBusy("reset");
    const eventId = crypto.randomUUID();
    const response = await fetch("/api/webhook/quota-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId })
    });
    addResult("Reset provider quota", await response.json());
    setBusy("");
  }

  async function callWebhookMultipleTimes() {
    setBusy("webhook");
    const eventId = crypto.randomUUID();
    const responses = await Promise.all(
      [1, 2, 3].map(async () => {
        const response = await fetch("/api/webhook/quota-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId })
        });
        return response.json();
      })
    );
    addResult("Repeated webhook calls", responses);
    setBusy("");
  }

  async function generateLeads() {
    setBusy("leads");
    const response = await fetch("/api/test-tools/generate-leads", {
      method: "POST"
    });
    addResult("Generated 10 concurrent leads", await response.json());
    setBusy("");
  }

  return (
    <section className="content-grid">
      <div>
        <p className="eyebrow">Testing Panel</p>
        <h1>Test Tools</h1>
      </div>

      <div className="tool-grid">
        <button className="button primary" onClick={resetQuota} disabled={Boolean(busy)}>
          Reset quota to 10
        </button>
        <button
          className="button secondary"
          onClick={callWebhookMultipleTimes}
          disabled={Boolean(busy)}
        >
          Call webhook multiple times
        </button>
        <button className="button secondary" onClick={generateLeads} disabled={Boolean(busy)}>
          Generate 10 leads instantly
        </button>
      </div>

      <div className="results-panel">
        {results.length === 0 ? (
          <p className="empty-state">No test results yet.</p>
        ) : (
          results.map((result, index) => (
            <article className="result-item" key={`${result.title}-${index}`}>
              <h2>{result.title}</h2>
              <pre>{result.body}</pre>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
