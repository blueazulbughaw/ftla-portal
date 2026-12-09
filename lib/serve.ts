// ============================================================
// "Ways I can help": asked when someone first signs in, and changeable under My Settings.
// Organization teams see the answers on their Members page.
// ============================================================

export const SERVE_OPTIONS = [
  "Volunteer at events",
  "Speak or lead a session",
  "Mentor or judge",
  "Join a build team",
  "Pray for the community",
  "Host or sponsor an event",
] as const;

/** Keeps only the known choices from a submitted form. */
export const readServe = (values: FormDataEntryValue[]) =>
  [...new Set(values.map(String))].filter((v) => (SERVE_OPTIONS as readonly string[]).includes(v));
