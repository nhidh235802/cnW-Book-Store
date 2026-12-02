/** Longest password the API accepts. */
export const PASSWORD_MAX_LENGTH = 72;

export const PASSWORD_HINT = "At least 8 characters, with at least one letter and one number.";

/** Same rule as the API: 8–72 characters, with at least one letter and one digit. Null when acceptable. */
export function passwordProblem(password: string) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > PASSWORD_MAX_LENGTH) return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password needs at least one letter and one number.";
  return null;
}
