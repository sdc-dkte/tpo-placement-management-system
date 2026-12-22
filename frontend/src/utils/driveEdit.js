export function driveDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function driveDatePayload(value, originalValue) {
  if (!value) return null;
  if (originalValue && value === driveDateInput(originalValue)) return originalValue;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Enter a valid date and time.");
  return date.toISOString();
}
