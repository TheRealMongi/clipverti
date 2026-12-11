const encoder = new TextEncoder();
export function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export function randomCode(): string {
  // Rejection sampling avoids modulo bias for a six-digit space.
  const limit = Math.floor(2 ** 32 / 1_000_000) * 1_000_000;
  let value: number;
  do {
    value = crypto.getRandomValues(new Uint32Array(1))[0] ?? limit;
  } while (value >= limit);
  return (value % 1_000_000).toString().padStart(6, "0");
}
export async function keyedHash(
  secret: string,
  purpose: string,
  value: string,
): Promise<string> {
  if (encoder.encode(secret).length < 32)
    throw new Error("Auth secret required");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(JSON.stringify([purpose, value])),
  );
  return Array.from(new Uint8Array(signature), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
