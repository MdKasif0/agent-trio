import { describe, expect, it } from "vitest";
import { parseSpokenEvent } from "./voice";

const today = new Date(2027, 0, 6); // Wednesday 6 Jan 2027

describe("parseSpokenEvent", () => {
  it("reads the example brief", () => {
    expect(parseSpokenEvent("Birthday for 30 kids in Pune, ₹20,000", today)).toEqual({
      eventType: "Birthday",
      guests: 30,
      city: "Pune",
      budget: 20000,
    });
  });

  it("understands lakh, k and rupees wording, dates and time ranges", () => {
    expect(parseSpokenEvent("College tech fest for 400 students in Bangalore with a budget of 1.5 lakh on 21st February from 9 am to 6 pm", today)).toEqual({
      eventType: "College tech fest",
      guests: 400,
      city: "Bengaluru",
      budget: 150000,
      date: "2027-02-21",
      startTime: "09:00",
      endTime: "18:00",
    });
    expect(parseSpokenEvent("team offsite 25 people 40k rupees next saturday", today)).toMatchObject({ budget: 40000, guests: 25, date: "2027-01-09" });
    expect(parseSpokenEvent("Wedding reception in Jaipur, 8 lakh rupees, 250 guests, tomorrow at 7 pm", today)).toMatchObject({
      budget: 800000,
      guests: 250,
      city: "Jaipur",
      date: "2027-01-07",
      startTime: "19:00",
      endTime: "23:00",
    });
  });

  it("handles 'in N weeks', 4 to 8 pm, and a city it doesn't know", () => {
    expect(parseSpokenEvent("Farewell party for 60 people in Shillong in 2 weeks from 4 to 8 pm, Rs 30000", today)).toMatchObject({
      eventType: "Farewell party",
      city: "Shillong",
      date: "2027-01-20",
      startTime: "16:00",
      endTime: "20:00",
      budget: 30000,
      guests: 60,
    });
  });

  it("leaves out anything that wasn't said", () => {
    expect(parseSpokenEvent("a small get together", today)).toEqual({ eventType: "Small get together" });
  });
});
