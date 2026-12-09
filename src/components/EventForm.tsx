"use client";

import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { formatCount, formatMoney, localDateOffset } from "@/lib/format";
import { PRESETS } from "@/lib/presets";
import type { EventInput } from "@/lib/types";
import type { SpokenEvent } from "@/lib/voice";
import VoiceBrief from "@/components/VoiceBrief";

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

function createInitialValues(): FormValues {
  return {
    eventType: "",
    date: localDateOffset(0),
    budget: "",
    guests: "",
    city: "",
    startTime: "10:00",
    endTime: "18:00",
    notes: "",
  };
}

const presets = PRESETS.map((p) => ({
  label: p.label,
  budget: p.input.budget,
  guests: p.input.guests,
  values: (): FormValues => ({
    eventType: p.input.eventType,
    date: localDateOffset(p.daysAhead),
    budget: String(p.input.budget),
    guests: String(p.input.guests),
    city: p.input.city ?? "",
    startTime: p.input.startTime ?? "10:00",
    endTime: p.input.endTime ?? "18:00",
    notes: p.input.notes ?? "",
  }),
}));

export default function EventForm({
  onSubmit,
  disabled,
}: {
  onSubmit: (input: EventInput) => void;
  disabled?: boolean;
}) {
  const [values, setValues] = useState<FormValues>(createInitialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [filled, setFilled] = useState<Set<FormField>>(() => new Set());
  const today = localDateOffset(0);
  const budgetAmount = Number(values.budget);
  const budgetPreview =
    values.budget.trim() && Number.isFinite(budgetAmount)
      ? formatMoney(budgetAmount, "INR")
      : null;

  function updateField(field: FormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setSelectedPreset(null);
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

  function applyVoice(fields: SpokenEvent, transcript: string) {
    const changed = new Set<FormField>();
    setValues((cur) => {
      const next = { ...cur };
      const put = (k: FormField, v: string | number | undefined) => {
        if (v === undefined || v === "") return;
        next[k] = String(v);
        changed.add(k);
      };
      put("eventType", fields.eventType);
      put("date", fields.date && fields.date >= today ? fields.date : undefined);
      put("budget", fields.budget);
      put("guests", fields.guests);
      put("city", fields.city);
      put("startTime", fields.startTime);
      put("endTime", fields.endTime);
      const spoken = `Spoken brief: "${transcript}"`;
      if (!cur.notes.includes(spoken)) next.notes = [cur.notes.trim(), spoken].filter(Boolean).join("\n");
      return next;
    });
    setSelectedPreset(null);
    setErrors({});
    window.setTimeout(() => {
      setFilled(new Set(changed));
      window.setTimeout(() => setFilled(new Set()), 1600);
    }, 0);
  }

  function applyPreset(preset: (typeof presets)[number]) {
    setValues(preset.values());
    setErrors({});
    setSelectedPreset(preset.label);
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
    } else if (!Number.isInteger(guests) || guests < 1) {
      nextErrors.guests = "Guests must be a positive whole number.";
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

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.currentTarget.requestSubmit();
    }
  }

  function handleChange(field: FormField) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      updateField(field, event.target.value);
    };
  }

  function errorFor(field: FormField) {
    const error = errors[field];
    return error ? (
      <p className="mt-1 text-[13px] text-bad" id={`${field}-error`} role="alert">
        {error}
      </p>
    ) : null;
  }

  return (
    <section aria-label="Event details form">
      <VoiceBrief disabled={disabled} onParsed={applyVoice} />
      <div className="mb-3">
        <p className="text-[13px] text-ink-3">Start from a preset, or describe your own event below.</p>
      </div>

      <div
        role="group"
        aria-label="Event presets"
        className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={disabled}
            aria-pressed={selectedPreset === preset.label}
            onClick={() => applyPreset(preset)}
            className={`card card-interactive min-h-16 rounded-2xl border px-3 py-2.5 text-left transition-colors duration-[120ms] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
              selectedPreset === preset.label
                ? "border-ink ring-2 ring-ink"
                : "border-line hover:border-line-strong"
            }`}
          >
            <span className="block text-[13px] font-medium text-ink">{preset.label}</span>
            <span className="mt-0.5 block text-[11px] leading-snug text-ink-3">
              <span className="font-mono tabular-nums">{formatMoney(preset.budget, "INR")}</span>
              {" · "}
              <span className="font-mono tabular-nums">{formatCount(preset.guests)} guests</span>
            </span>
          </button>
        ))}
      </div>

      {/* Ctrl/⌘+Enter submits from any field: a delegated shortcut on top of the native form, not a replacement for it. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate aria-keyshortcuts="Control+Enter Meta+Enter">
        <fieldset disabled={disabled} className="min-w-0">
          <legend className="sr-only">Event details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="eventType" className="label mb-1.5">
                Event type
              </label>
              <input
                id="eventType"
                aria-required="true"
                data-filled={filled.has("eventType") || undefined}
                name="eventType"
                type="text"
                list="event-type-suggestions"
                value={values.eventType}
                onChange={handleChange("eventType")}
                aria-invalid={Boolean(errors.eventType)}
                aria-describedby={errors.eventType ? "eventType-error" : undefined}
                className="input [&::-webkit-calendar-picker-indicator]:hidden"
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
              <label htmlFor="date" className="label mb-1.5">
                Date
              </label>
              <input
                id="date"
                aria-required="true"
                data-filled={filled.has("date") || undefined}
                name="date"
                type="date"
                min={today}
                value={values.date}
                onChange={handleChange("date")}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? "date-error" : undefined}
                className="input"
              />
              {errorFor("date")}
            </div>

            <div>
              <label htmlFor="budget" className="label mb-1.5">
                Budget (₹)
              </label>
              <input
                id="budget"
                aria-required="true"
                data-filled={filled.has("budget") || undefined}
                name="budget"
                type="number"
                inputMode="numeric"
                min="1000"
                step="1"
                value={values.budget}
                onChange={handleChange("budget")}
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={
                  [budgetPreview ? "budget-preview" : null, errors.budget ? "budget-error" : null]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                className="input"
                placeholder="25000"
              />
              {budgetPreview ? (
                <p id="budget-preview" className="hint mt-1">
                  {budgetPreview}
                </p>
              ) : null}
              {errorFor("budget")}
            </div>

            <div>
              <label htmlFor="guests" className="label mb-1.5">
                Guests
              </label>
              <input
                id="guests"
                aria-required="true"
                data-filled={filled.has("guests") || undefined}
                name="guests"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={values.guests}
                onChange={handleChange("guests")}
                aria-invalid={Boolean(errors.guests)}
                aria-describedby={errors.guests ? "guests-error" : undefined}
                className="input"
                placeholder="60"
              />
              {errorFor("guests")}
            </div>

            <div>
              <label htmlFor="city" className="label mb-1.5">
                City <span className="text-ink-3">(optional)</span>
              </label>
              <input
                id="city"
                data-filled={filled.has("city") || undefined}
                name="city"
                type="text"
                value={values.city}
                onChange={handleChange("city")}
                className="input"
                placeholder="e.g. Pune"
              />
            </div>

            <div>
              <label htmlFor="startTime" className="label mb-1.5">
                Start time
              </label>
              <input
                id="startTime"
                data-filled={filled.has("startTime") || undefined}
                name="startTime"
                type="time"
                value={values.startTime}
                onChange={handleChange("startTime")}
                aria-invalid={Boolean(errors.startTime)}
                aria-describedby={errors.startTime ? "startTime-error" : undefined}
                className="input"
              />
              {errorFor("startTime")}
            </div>

            <div>
              <label htmlFor="endTime" className="label mb-1.5">
                End time
              </label>
              <input
                id="endTime"
                data-filled={filled.has("endTime") || undefined}
                name="endTime"
                type="time"
                value={values.endTime}
                onChange={handleChange("endTime")}
                aria-invalid={Boolean(errors.endTime)}
                aria-describedby={errors.endTime ? "endTime-error" : undefined}
                className="input"
              />
              {errorFor("endTime")}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="notes" className="label mb-1.5">
                Notes <span className="text-ink-3">(optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                value={values.notes}
                onChange={handleChange("notes")}
                className="input"
                placeholder="e.g. vegetarian food, outdoor, needs a stage and projector"
              />
            </div>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={disabled}
          aria-busy={disabled}
          className="btn btn-primary btn-lg mt-5 w-full"
        >
          {disabled ? (
            <>
              <span aria-hidden="true" className="spinner" />
              <span>Agents at work…</span>
            </>
          ) : (
            <>
              <span>Assemble the Agent Trio</span>
              <kbd className="kbd hidden sm:inline-flex">⌘↵</kbd>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
