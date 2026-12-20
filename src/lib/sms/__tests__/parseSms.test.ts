import { describe, expect, it } from "vitest";
import { hashSms, parseSmsBatch, parseSmsMessage } from "../parseSms";
import type { SmsSource } from "../types";
import { SMS_FIXTURES } from "./fixtures";

describe("Egyptian bank & wallet SMS parser", () => {
  it("contains at least 10 fixtures for every supported source", () => {
    const sources: SmsSource[] = [
      "cib",
      "nbe",
      "banque_misr",
      "vodafone_cash",
      "instapay",
      "generic",
    ];
    for (const s of sources) {
      const count = SMS_FIXTURES.filter((f) => f.source === s).length;
      expect(count, `Expected >= 10 fixtures for ${s}`).toBeGreaterThanOrEqual(10);
    }
  });

  it("parses every fixture accurately", () => {
    for (const fixture of SMS_FIXTURES) {
      const parsed = parseSmsMessage(fixture.text, "2026-12-20");
      expect(parsed, `Failed to parse: ${fixture.text}`).not.toBeNull();
      expect(parsed!.source, `Source mismatch for: ${fixture.text}`).toBe(fixture.source);
      expect(parsed!.type, `Type mismatch for: ${fixture.text}`).toBe(fixture.type);
      expect(parsed!.amount, `Amount mismatch for: ${fixture.text}`).toBeCloseTo(fixture.amount, 2);
      expect(parsed!.currency, `Currency mismatch for: ${fixture.text}`).toBe(fixture.currency);
    }
  });

  it("produces stable dedupe hashes regardless of whitespace or digit script", () => {
    const a = "CIB: Debited EGP 450.00 at CARREFOUR";
    const b = "  cib:  debited  egp  ٤٥٠.٠٠  at  carrefour  ";
    expect(hashSms(a)).toBe(hashSms(b));
  });

  it("parses multi-SMS batches separated by blank lines or newlines", () => {
    const batch = `${SMS_FIXTURES[0].text}\n\n${SMS_FIXTURES[20].text}\n\n${SMS_FIXTURES[30].text}`;
    const parsed = parseSmsBatch(batch, "2026-12-20");
    expect(parsed).toHaveLength(3);
    expect(parsed.map((p) => p.source)).toEqual(["cib", "banque_misr", "vodafone_cash"]);
  });

  it("returns null for non-transaction noise messages", () => {
    expect(parseSmsMessage("Your OTP code is 482910. Never share it.")).toBeNull();
    expect(parseSmsMessage("Hello world")).toBeNull();
  });
});
