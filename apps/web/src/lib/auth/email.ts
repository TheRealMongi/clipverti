import { t } from "../i18n/en";
export function resendSender(key: string, from: string) {
  if (!key) throw new Error("Email credential required");
  return async (
    email: string,
    code: string,
    challenge: string,
  ): Promise<void> => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `login/${challenge}`,
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: t("authEmailSubject"),
        text: t("authEmailText")(code),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Email delivery request failed");
  };
}
