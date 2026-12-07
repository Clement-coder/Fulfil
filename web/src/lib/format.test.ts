import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatGas,
  formatNgn,
  formatTimeLeft,
  formatTusd8,
  formatUnitsFixed,
  maskAccount,
  normalizeName,
  shortHex,
} from "./format";

const B = BigInt;

describe("formatUnitsFixed", () => {
  it("formats without floating point and groups thousands", () => {
    expect(formatUnitsFixed(B("123456789012345678"), 6)).toBe("123,456,789,012.345678");
    expect(formatUnitsFixed(B(1), 6)).toBe("0.000001");
    expect(formatUnitsFixed(B(0), 6)).toBe("0");
  });
  it("pads and truncates decimals", () => {
    expect(formatUnitsFixed(B(1_500_000), 6, { minDecimals: 2 })).toBe("1.50");
    expect(formatUnitsFixed(B(1_239_999), 6, { maxDecimals: 2 })).toBe("1.23");
  });
  it("handles negatives", () => {
    expect(formatUnitsFixed(B(-2_500_000), 6, { minDecimals: 2 })).toBe("-2.50");
  });
});

describe("money helpers", () => {
  it("formats tUSD8 with 2–6 decimals", () => {
    expect(formatTusd8(B(159_481_013))).toBe("159.481013");
    expect(formatTusd8(B(5_000_000))).toBe("5.00");
    expect(formatTusd8(B(5_000_000), { symbol: true })).toBe("5.00 tUSD8");
  });
  it("formats kobo as naira", () => {
    expect(formatNgn(B(25_000_000))).toBe("₦250,000.00");
    expect(formatNgn(B(5), { symbol: false })).toBe("0.05");
  });
  it("formats gas balances", () => {
    expect(formatGas(B("12345678900000000"))).toBe("0.0123");
  });
});

describe("maskAccount", () => {
  it("shows only the last four digits", () => {
    expect(maskAccount("0123454821")).toBe("•••• 4821");
    expect(maskAccount("012 345 4821")).toBe("•••• 4821");
  });
});

describe("shortHex", () => {
  it("shortens long hex strings", () => {
    expect(shortHex("0x1234567890abcdef1234")).toBe("0x1234…1234");
    expect(shortHex("0x12")).toBe("0x12");
  });
});

describe("time helpers", () => {
  it("formats time left", () => {
    expect(formatTimeLeft(0)).toBe("Expired");
    expect(formatTimeLeft(-5)).toBe("Expired");
    expect(formatTimeLeft(45_000)).toBe("45s");
    expect(formatTimeLeft(245_000)).toBe("4m 05s");
    expect(formatTimeLeft((2 * 60 + 14) * 60_000)).toBe("2h 14m");
    expect(formatTimeLeft(3 * 86_400_000 + 3_600_000)).toBe("3d 1h");
  });
  it("formats durations", () => {
    expect(formatDuration(15)).toBe("15 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(90)).toBe("1 h 30 min");
    expect(formatDuration(1440)).toBe("1 day");
    expect(formatDuration(4320)).toBe("3 days");
  });
});

describe("normalizeName", () => {
  it("ignores case, spacing and punctuation", () => {
    expect(normalizeName("  ADAEZE   Okafor. ")).toBe("adaeze okafor");
    expect(normalizeName("O'Brien-Smith")).toBe("o brien smith");
    expect(normalizeName("Chidinmá Eze")).toBe("chidinma eze");
  });
});
