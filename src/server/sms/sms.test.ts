import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { OtpError, sendOtp } from "../orders/phone-otp";
import { getSmsProvider, usingRealSms } from "./registry";
import { consoleSmsProvider } from "./console";
import { otpMessage } from "./messages";
import { SmsError } from "./provider";

/**
 * SMS delivery: provider selection, message shape, and — the point of the whole
 * change — that an OTP is actually dispatched on send and that a delivery
 * failure surfaces to the caller instead of leaving them with no code.
 */

let ctx: TestDb;
beforeAll(async () => {
  ctx = await createTestDb();
}, 60_000);
afterAll(async () => {
  await ctx.close();
});

describe("provider selection", () => {
  it("uses the console provider when no real credentials are configured", () => {
    // The suite runs without SMS_* env, so this must never resolve to the real one.
    expect(usingRealSms()).toBe(false);
    expect(getSmsProvider()).toBe(consoleSmsProvider);
  });

  it("the console provider reports success and sends nothing over the network", async () => {
    const res = await consoleSmsProvider.send("+8801710000001", "hello");
    expect(res.providerRef).toBeNull();
  });
});

describe("otp message", () => {
  it("contains the code and the expiry, and fits one SMS segment", () => {
    const msg = otpMessage("123456", 5);
    expect(msg).toContain("123456");
    expect(msg).toMatch(/5 minutes/);
    expect(msg.length).toBeLessThanOrEqual(160);
  });
});

describe("sendOtp dispatches the code", () => {
  it("calls the SMS provider with the code when a challenge is created", async () => {
    const spy = vi.spyOn(consoleSmsProvider, "send");
    const sent = await sendOtp(ctx.db, "01710000010");
    expect(spy).toHaveBeenCalledOnce();
    const [to, message] = spy.mock.calls[0]!;
    expect(to).toBe("+8801710000010");
    expect(message).toContain(sent.code); // the very code we stored is the one texted
    spy.mockRestore();
  });

  it("surfaces a delivery FAILURE as an OtpError rather than a silent success", async () => {
    // A gateway that rejects the send must not leave the user thinking a code is
    // on its way. getSmsProvider() resolves to the console provider here, so make
    // ITS send throw to exercise sendOtp's failure path.
    const spy = vi
      .spyOn(consoleSmsProvider, "send")
      .mockRejectedValue(new SmsError("unavailable", "boom"));
    const err = await sendOtp(ctx.db, "01710000011").catch((e) => e);
    expect(err).toBeInstanceOf(OtpError);
    expect(err.code).toBe("send_failed");
    spy.mockRestore();
  });
});
