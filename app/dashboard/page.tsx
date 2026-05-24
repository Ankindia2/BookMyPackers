"use client";

import { useCallback, useEffect, useState } from "react";

type ProviderDashboard = {
  id: number;
  name: string;
  monthlyQuota: number;
  remainingQuota: number;
  leadsReceived: number;
  leads: {
    id: string;
    assignedAt: string;
    customerName: string;
    phoneNumber: string;
    city: string;
    service: string;
    description: string;
  }[];
};

type DashboardData = {
  generatedAt: string;
  providers: ProviderDashboard[];
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      const nextData = await response.json();

      if (!response.ok) {
        throw new Error(nextData.error?.message ?? "Dashboard data failed.");
      }

      setData(nextData);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Dashboard data failed.");
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const timer = window.setInterval(loadDashboard, 3000);
    return () => window.clearInterval(timer);
  }, [loadDashboard]);

  return (
    <section className="dashboard-shell">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Provider Dashboard</p>
          <h1>Live Lead Assignments</h1>
        </div>
        <span className="status-pill">
          {data ? new Date(data.generatedAt).toLocaleTimeString() : "Loading"}
        </span>
      </div>

      {error && <div className="notice error">{error}</div>}

      <div className="provider-grid">
        {data?.providers.map((provider) => (
          <article className="provider-card" key={provider.id}>
            <div className="provider-head">
              <div>
                <h2>{provider.name}</h2>
                <span>Provider {provider.id}</span>
              </div>
              <strong>{provider.remainingQuota}</strong>
            </div>

            <div className="metric-row">
              <div>
                <span>Remaining quota</span>
                <strong>
                  {provider.remainingQuota}/{provider.monthlyQuota}
                </strong>
              </div>
              <div>
                <span>Leads received</span>
                <strong>{provider.leadsReceived}</strong>
              </div>
            </div>

            <div className="lead-list">
              {provider.leads.length === 0 ? (
                <p className="empty-state">No leads assigned.</p>
              ) : (
                provider.leads.map((lead) => (
                  <div className="lead-item" key={lead.id}>
                    <div>
                      <strong>{lead.customerName}</strong>
                      <span>
                        {lead.service} - {lead.city}
                      </span>
                    </div>
                    <span>{lead.phoneNumber}</span>
                  </div>
                ))
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
