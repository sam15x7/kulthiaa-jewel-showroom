import QRCode from "qrcode";
import { route } from "@/server/api";
import { ApiError, beginTotp, confirmTotp, disableTotp } from "@/server/auth";
import { totpCode, totpDisable } from "@/server/schemas";

/** Begin two-factor setup: returns a fresh secret, its otpauth link and a QR code. Directors only. */
export const POST = route({ role: "DIRECTOR" }, async ({ auth, audit }) => {
  if (auth!.user.totpEnabled) throw new ApiError(409, "Two-factor is already on.", "already_enabled");
  const { secret, uri } = await beginTotp(auth!.user);
  await audit("totp.begin", "user", auth!.user.id);
  return { secret, uri, qr: await QRCode.toString(uri, { type: "svg", margin: 1, width: 192 }) };
});

export const PUT = route({ role: "DIRECTOR", body: totpCode }, async ({ auth, body, audit }) => {
  if (!(await confirmTotp(auth!.user, body.code))) throw new ApiError(400, "That code is not right. Check your authenticator and try again.", "totp_invalid");
  await audit("totp.enable", "user", auth!.user.id);
  return { enabled: true };
});

export const DELETE = route({ role: "DIRECTOR", body: totpDisable }, async ({ auth, body, audit }) => {
  if (!(await disableTotp(auth!.user, body.password))) throw new ApiError(403, "Password is not right.", "bad_password");
  await audit("totp.disable", "user", auth!.user.id);
  return { enabled: false };
});
