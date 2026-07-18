/** SMS copy. Kept short — one segment (≤160 chars) is one message's worth of cost. */

export function otpMessage(code: string, expiresInMinutes: number): string {
  return `${code} is your Tareq & Co verification code. It expires in ${expiresInMinutes} minutes. Do not share it with anyone.`;
}
