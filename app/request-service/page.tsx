"use client";

import { FormEvent, useEffect, useState } from "react";

type Service = {
  id: number;
  name: string;
};

type SubmitState =
  | { status: "idle"; message: "" }
  | { status: "loading"; message: string }
  | { status: "success"; message: string; providers: string[] }
  | { status: "error"; message: string };

const initialForm = {
  name: "",
  phoneNumber: "",
  city: "",
  serviceId: "1",
  description: ""
};

export default function RequestServicePage() {
  const [services, setServices] = useState<Service[]>([]);
  const [form, setForm] = useState(initialForm);
  const [submitState, setSubmitState] = useState<SubmitState>({
    status: "idle",
    message: ""
  });

  useEffect(() => {
    fetch("/api/services")
      .then((response) => response.json())
      .then((data) => setServices(data.services ?? []))
      .catch(() =>
        setSubmitState({
          status: "error",
          message: "Services could not be loaded."
        })
      );
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitState({ status: "loading", message: "Saving lead..." });

    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        serviceId: Number(form.serviceId)
      })
    });

    const data = await response.json();

    if (!response.ok) {
      setSubmitState({
        status: "error",
        message: data.error?.message ?? "Lead could not be saved."
      });
      return;
    }

    setForm(initialForm);
    setSubmitState({
      status: "success",
      message: `Lead saved for ${data.lead.service.name}.`,
      providers: data.lead.assignments.map(
        (assignment: { provider: { name: string } }) => assignment.provider.name
      )
    });
  }

  return (
    <section className="content-grid">
      <div>
        <p className="eyebrow">Customer Form</p>
        <h1>Request Service</h1>
      </div>

      <form className="form-panel" onSubmit={handleSubmit}>
        <label>
          Name
          <input
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
          />
        </label>

        <label>
          Phone Number
          <input
            value={form.phoneNumber}
            onChange={(event) =>
              setForm({ ...form, phoneNumber: event.target.value })
            }
            inputMode="tel"
            required
          />
        </label>

        <label>
          City
          <input
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
            required
          />
        </label>

        <label>
          Service Type
          <select
            value={form.serviceId}
            onChange={(event) =>
              setForm({ ...form, serviceId: event.target.value })
            }
            required
          >
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>
        </label>

        <label className="full-span">
          Description
          <textarea
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
            rows={5}
            required
          />
        </label>

        <button className="button primary" disabled={submitState.status === "loading"}>
          Submit lead
        </button>

        {submitState.status !== "idle" && (
          <div className={`notice ${submitState.status}`}>
            <p>{submitState.message}</p>
            {submitState.status === "success" && (
              <p>Assigned to {submitState.providers.join(", ")}.</p>
            )}
          </div>
        )}
      </form>
    </section>
  );
}
