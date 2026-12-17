export type Mail = { to: string; subject: string; text: string };

/** Mails captured during tests. */
export const testOutbox: Mail[] = [];

/**
 * Sends an email. No mail provider is connected yet: in development the
 * message is written to the server console so the flow can be tried locally.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (process.env.NODE_ENV === "test") {
    testOutbox.push(mail);
    return;
  }
  if (process.env.NODE_ENV !== "production") {
    console.info(`\n[dev mail] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }
  console.warn(`No mail provider is configured; the message "${mail.subject}" was not sent.`);
}
