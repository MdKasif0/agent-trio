"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import type { EventInput } from "@/lib/types";

type FormValues = {
  eventType: string;
  date: string;
  budget: string;
  guests: string;
  city: string;
  startTime: string;
  endTime: string;
  notes: string;
};

type FormField = keyof FormValues;
type FormErrors = Partial<Record<FormField, string>>;

const inputClassName =
  "w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60";

function localDateAfter(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createInitialValues(): FormValues {
  return {
    eventType: "",
    date: localDateAfter(0),
    budget: "",
    guests: "",
    city: "",
    startTime: "10:00",
    endTime: "18:00",
    notes: "",
  };
}

const presets: {
  label: string;
  values: () => FormValues;
}[] = [
  {
    label: "College fest",
    values: () => ({
      eventType: "College tech fest",
      date: localDateAfter(30),
      budget: "150000",
      guests: "400",
      city: "Pune",
      startTime: "09:00",
      endTime: "20:00",
      notes: "2 tracks: hackathon + cultural night, need sound system",
    }),
  },
  {
    label: "Workshop",
    values: () => ({
      eventType: "AI workshop",
      date: localDateAfter(14),
      budget: "25000",
      guests: "60",
      city: "Bengaluru",
      startTime: "10:00",
      endTime: "17:00",
      notes: "hands-on, needs Wi-Fi and laptops charging",
    }),
  },
  {
    label: "Birthday party",
    values: () => ({
      eventType: "10th birthday party",
      date: localDateAfter(10),
      budget: "15000",
      guests: "30",
      city: "Mumbai",
      startTime: "16:00",
      endTime: "20:00",
      notes: "kids + parents, cake, games, eggless",
    }),
  },
];

export default function EventForm({
  onSubmit,
  disabled,
}: {
  onSubmit: (input: EventInput) => void;
  disabled?: boolean;
}) {
  const [values, setValues] = useState<FormValues>(createInitialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const today = localDateAfter(0);

  function updateField(field: FormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      if (field === "startTime" || field === "endTime") {
        delete next.startTime;
        delete next.endTime;
      }
      return next;
    });
  }

  function applyPreset(preset: (typeof presets)[number]) {
    setValues(preset.values());
    setErrors({});
  }

  function validate(): FormErrors {
    const nextErrors: FormErrors = {};
    const budget = Number(values.budget);
    const guests = Number(values.guests);

    if (!values.eventType.trim()) {
      nextErrors.eventType = "Enter an event type.";
    }
    if (!values.date) {
      nextErrors.date = "Choose an event date.";
    } else if (values.date < today) {
      nextErrors.date = "Choose today or a future date.";
    }
    if (!values.budget.trim()) {
      nextErrors.budget = "Enter a budget.";
    } else if (!Number.isFinite(budget) || budget < 1000) {
      nextErrors.budget = "Budget must be at least ₹1,000.";
    }
    if (!values.guests.trim()) {
      nextErrors.guests = "Enter the number of guests.";
    } else if (!Number.isFinite(guests) || guests < 1) {
      nextErrors.guests = "Guests must be a positive number.";
    }
    if (!values.startTime) {
      nextErrors.startTime = "Choose a start time.";
    }
    if (!values.endTime) {
      nextErrors.endTime = "Choose an end time.";
    } else if (values.startTime && values.endTime <= values.startTime) {
      nextErrors.endTime = "End time must be after start time.";
    }

    return nextErrors;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      eventType: values.eventType.trim(),
      date: values.date,
      budget: Number(values.budget),
      guests: Number(values.guests),
      currency: "INR",
      ...(values.city.trim() ? { city: values.city.trim() } : {}),
      startTime: values.startTime,
      endTime: values.endTime,
      ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    });
  }

  function handleChange(field: FormField) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      updateField(field, event.target.value);
    };
  }

  function errorFor(field: FormField) {
    const error = errors[field];
    return error ? (
      <p className="mt-1 text-sm text-rose-400" id={`${field}-error`} role="alert">
        {error}
      </p>
    ) : null;
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-100">Start planning</h2>
        <p className="mt-1 text-sm text-slate-400">Choose a preset or tell us about your event.</p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" aria-label="Event presets">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={disabled}
            onClick={() => applyPreset(preset)}
            className="rounded-full border border-white/10 bg-slate-900/70 px-3 py-1.5 text-sm text-slate-300 transition hover:border-violet-400/50 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={disabled} className="min-w-0">
          <legend className="sr-only">Event details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="eventType" className="mb-1.5 block text-sm font-medium text-slate-300">
                Event type
              </label>
              <input
                id="eventType"
                name="eventType"
                type="text"
                list="event-type-suggestions"
                value={values.eventType}
                onChange={handleChange("eventType")}
                aria-invalid={Boolean(errors.eventType)}
                aria-describedby={errors.eventType ? "eventType-error" : undefined}
                className={inputClassName}
                placeholder="e.g. Team offsite"
              />
              <datalist id="event-type-suggestions">
                <option value="College tech fest" />
                <option value="AI workshop" />
                <option value="Birthday party" />
                <option value="Wedding reception" />
                <option value="Team offsite" />
              </datalist>
              {errorFor("eventType")}
            </div>

            <div>
              <label htmlFor="date" className="mb-1.5 block text-sm font-medium text-slate-300">
                Date
              </label>
              <input
                id="date"
                name="date"
                type="date"
                min={today}
                value={values.date}
                onChange={handleChange("date")}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? "date-error" : undefined}
                className={inputClassName}
              />
              {errorFor("date")}
            </div>

            <div>
              <label htmlFor="budget" className="mb-1.5 block text-sm font-medium text-slate-300">
                Budget (₹)
              </label>
              <input
                id="budget"
                name="budget"
                type="number"
                min="1000"
                step="1"
                value={values.budget}
                onChange={handleChange("budget")}
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={errors.budget ? "budget-error" : undefined}
                className={inputClassName}
                placeholder="25000"
              />
              {errorFor("budget")}
            </div>

            <div>
              <label htmlFor="guests" className="mb-1.5 block text-sm font-medium text-slate-300">
                Guests
              </label>
              <input
                id="guests"
                name="guests"
                type="number"
                min="1"
                step="1"
                value={values.guests}
                onChange={handleChange("guests")}
                aria-invalid={Boolean(errors.guests)}
                aria-describedby={errors.guests ? "guests-error" : undefined}
                className={inputClassName}
                placeholder="60"
              />
              {errorFor("guests")}
            </div>

            <div>
              <label htmlFor="city" className="mb-1.5 block text-sm font-medium text-slate-300">
                City <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="city"
                name="city"
                type="text"
                value={values.city}
                onChange={handleChange("city")}
                className={inputClassName}
                placeholder="e.g. Pune"
              />
            </div>

            <div>
              <label htmlFor="startTime" className="mb-1.5 block text-sm font-medium text-slate-300">
                Start time
              </label>
              <input
                id="startTime"
                name="startTime"
                type="time"
                value={values.startTime}
                onChange={handleChange("startTime")}
                aria-invalid={Boolean(errors.startTime)}
                aria-describedby={errors.startTime ? "startTime-error" : undefined}
                className={inputClassName}
              />
              {errorFor("startTime")}
            </div>

            <div>
              <label htmlFor="endTime" className="mb-1.5 block text-sm font-medium text-slate-300">
                End time
              </label>
              <input
                id="endTime"
                name="endTime"
                type="time"
                value={values.endTime}
                onChange={handleChange("endTime")}
                aria-invalid={Boolean(errors.endTime)}
                aria-describedby={errors.endTime ? "endTime-error" : undefined}
                className={inputClassName}
              />
              {errorFor("endTime")}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-slate-300">
                Notes <span className="text-slate-500">(optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                value={values.notes}
                onChange={handleChange("notes")}
                className={inputClassName}
                placeholder="e.g. vegetarian food, outdoor, needs a stage and projector"
              />
            </div>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={disabled}
          aria-busy={disabled}
          className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 font-semibold text-white transition hover:bg-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {disabled ? "Assembling the Agent Trio…" : "Assemble the Agent Trio"}
        </button>
      </form>
    </section>
  );
}
