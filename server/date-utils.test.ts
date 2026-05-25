import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatDateOnlyInTimezone,
  isDateOnlyValue,
  normalizeDateOnlyValue,
} from "@shared/date";

describe("date utils", () => {
  it("rejects slash-formatted dates from older clients", () => {
    expect(normalizeDateOnlyValue("2026/02/10")).toBeNull();
    expect(normalizeDateOnlyValue("2026/02/31")).toBeNull();
  });

  it("normalizes timestamps using the Tokyo business timezone", () => {
    expect(normalizeDateOnlyValue("2026-02-10T15:30:00.000Z")).toBe(
      "2026-02-11"
    );
  });

  it("keeps timezone-less datetime strings on their original calendar date", () => {
    expect(normalizeDateOnlyValue("2026-02-10 23:30:00")).toBe("2026-02-10");
  });

  it("rejects impossible calendar dates", () => {
    expect(isDateOnlyValue("2026-02-31")).toBe(false);
    expect(normalizeDateOnlyValue("2026-02-31")).toBeNull();
  });

  it("formats the current business date in Tokyo", () => {
    expect(formatDateOnlyInTimezone(new Date("2026-02-10T15:30:00.000Z"))).toBe(
      "2026-02-11"
    );
  });

  it("normalizes timestamps consistently outside the Tokyo process timezone", () => {
    const output = execFileSync(
      resolve(process.cwd(), "node_modules/.bin/tsx"),
      [
        "-e",
        `
          import { normalizeDateOnlyValue } from "./shared/date.ts";
          console.log(JSON.stringify({
            iso: normalizeDateOnlyValue("2026-02-10T15:30:00.000Z"),
            mysql: normalizeDateOnlyValue("2026-02-10 23:30:00"),
          }));
        `,
      ],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          TZ: "UTC",
        },
      }
    )
      .toString()
      .trim();

    expect(JSON.parse(output)).toEqual({
      iso: "2026-02-11",
      mysql: "2026-02-10",
    });
  });
});
