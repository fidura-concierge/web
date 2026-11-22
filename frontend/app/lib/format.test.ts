import { describe, expect, it } from "vitest";

import { formatDateLong, formatDayShort, formatDuration, formatWindow } from "./dates";
import { formatCents, formatRange } from "./money";
import { formatPhone } from "./phone";

describe("money", () => {
  it("formats cents", () => {
    expect(formatCents(23500)).toBe("$235.00");
    expect(formatRange(20000, 24000)).toBe("$200 – $240");
    expect(formatRange(8550, 11000)).toBe("$85.50 – $110");
  });
});

describe("dates (service time zone, not the browser's)", () => {
  const tz = "America/Los_Angeles";
  it("formats a calendar day without shifting it", () => {
    expect(formatDayShort("2026-11-23")).toBe("Mon, Nov 23, 2026");
  });
  it("formats windows and long dates in the service zone", () => {
    expect(formatWindow("2026-11-23T09:00:00-08:00", "2026-11-23T12:00:00-08:00", tz)).toBe("9:00 AM – 12:00 PM");
    expect(formatDateLong("2026-11-23T17:00:00Z", tz)).toBe("Monday, November 23, 2026");
  });
  it("describes durations", () => {
    expect(formatDuration(180)).toBe("About 3 hours");
    expect(formatDuration(150)).toBe("About 2.5 hours");
    expect(formatDuration(60)).toBe("About 1 hour");
  });
});

describe("phone", () => {
  it("formats E.164 US numbers", () => {
    expect(formatPhone("+18585550100")).toBe("(858) 555-0100");
  });
});
