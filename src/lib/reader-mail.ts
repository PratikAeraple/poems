import nodemailer from "nodemailer";

type SmtpConfig = { host: string; port: number; user: string; password: string; from: string; secure: boolean };

function smtpConfig(): SmtpConfig | null {
  const host = process.env.POEMS_SMTP_HOST?.trim() ?? "";
  const port = Number(process.env.POEMS_SMTP_PORT ?? "");
  const user = process.env.POEMS_SMTP_USER ?? "";
  const password = process.env.POEMS_SMTP_PASSWORD ?? "";
  const from = process.env.POEMS_SMTP_FROM?.trim() ?? "";
  const email = /^[^\s@<>]{1,128}@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/;
  if (!host || /[\s/\\]/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !email.test(from)) return null;
  const secureSetting = process.env.POEMS_SMTP_SECURE;
  if (secureSetting !== undefined && secureSetting !== "true" && secureSetting !== "false") return null;
  return { host, port, user, password, from, secure: secureSetting === "true" || (secureSetting === undefined && port === 465) };
}

export function readerEmailConfigured() {
  return smtpConfig() !== null;
}

export async function sendReaderEmail(to: string, subject: string, text: string) {
  const config = smtpConfig();
  if (!config) throw new Error("Reader email delivery is not configured");
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password },
    tls: { rejectUnauthorized: true },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
  });
  try {
    await transport.sendMail({ from: config.from, to, subject, text, disableFileAccess: true, disableUrlAccess: true });
  } finally {
    transport.close();
  }
}
