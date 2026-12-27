/** The same checks run again on the server; these only give people faster feedback. */
export type Rule = (value: string, all: Record<string, string>) => string | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const required = (message: string): Rule => (value) => (value ? undefined : message);
export const email: Rule = (value) =>
  !value ? "Enter your email address." : EMAIL.test(value) ? undefined : "Enter an email address like name@example.com.";
export const phone: Rule = (value) => {
  if (!value) return "Enter your phone number.";
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15 ? undefined : "Enter a phone number with at least 10 digits.";
};
export const minLength = (length: number, message: string): Rule => (value) => (value.length >= length ? undefined : message);
export const password: Rule = (value) => (value.length >= 8 ? undefined : "Use at least 8 characters.");
export const matches = (field: string, message: string): Rule => (value, all) => (value === all[field] ? undefined : message);
