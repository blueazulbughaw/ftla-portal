/** The male-or-female question, for demographics. */
export const GENDERS = ["Male", "Female"] as const;

export const readGender = (v: FormDataEntryValue | null): string | null => {
  const s = String(v ?? "");
  return (GENDERS as readonly string[]).includes(s) ? s : null;
};
