// A Gmail compose link pre-fills the browser UI. It does not confirm a saved draft
// or a sent message. Those outcomes belong to Gmail, not the placement portal.
export const MAX_GMAIL_BATCH_SIZE = 100;
export const MAX_COMPOSE_URL_LENGTH = 7000;
const ADDRESS = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i;
export const isEmailAddress = value => typeof value === "string" && value.length <= 254 && ADDRESS.test(value);

export function renderDriveTemplate(template, values) {
  if (typeof template !== "string") throw new Error("Email template must be text.");
  return template.replace(/{{\s*([^{}]+?)\s*}}/g, (_, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      throw new Error(`Unsupported placeholder {{${key}}}. Batch emails use a shared greeting; remove individual student names and PRNs.`);
    }
    return String(values[key] ?? "");
  });
}

export function gmailComposeUrl({ sender, recipients, subject, body }) {
  if (!isEmailAddress(sender)) throw new Error("Enter the Gmail / Google Workspace account you will send from.");
  if (!recipients.length || recipients.length > MAX_GMAIL_BATCH_SIZE || recipients.some(address => !isEmailAddress(address))) throw new Error("A Gmail batch must contain 1–100 valid student email addresses.");
  if (!subject.trim() || /[\r\n]/.test(subject)) throw new Error("Enter a subject on one line.");
  if (!body.trim()) throw new Error("Enter an email body.");
  const url = new URL("https://mail.google.com/mail/");
  url.search = new URLSearchParams({ authuser: sender, view: "cm", fs: "1", to: sender, bcc: recipients.join(","), su: subject, body }).toString();
  return url.toString();
}

export function prepareGmailDrafts({ students, sender, subject, body, values }) {
  const renderedSubject = renderDriveTemplate(subject, values);
  const renderedBody = renderDriveTemplate(body, values);
  const seen = new Set();
  const recipients = [];
  const invalid = [];
  let duplicates = 0;
  for (const student of students) {
    const address = String(student.email || student.user?.email || "").trim();
    if (!isEmailAddress(address)) {
      invalid.push({ prn: student.PRN || student.prn || "Unknown PRN", name: student.name || student.user?.name || "Student" });
      continue;
    }
    const key = address.toLowerCase();
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key); recipients.push(address);
  }
  const batches = [];
  const urlFor = addresses => gmailComposeUrl({ sender, recipients: addresses, subject: renderedSubject, body: renderedBody });
  let current = [];
  for (const address of recipients) {
    const next = [...current, address];
    if (next.length > MAX_GMAIL_BATCH_SIZE || urlFor(next).length > MAX_COMPOSE_URL_LENGTH) {
      if (current.length) batches.push({ recipients: current, url: urlFor(current) });
      current = [address];
      if (urlFor(current).length > MAX_COMPOSE_URL_LENGTH) throw new Error("This template is too long to open reliably in Gmail. Shorten it and put long instructions behind a link.");
    } else current = next;
  }
  if (current.length) batches.push({ recipients: current, url: urlFor(current) });
  return { subject: renderedSubject, body: renderedBody, batches, invalid, duplicates, recipientCount: recipients.length };
}
