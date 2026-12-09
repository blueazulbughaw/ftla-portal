/** Always last in the "What do you do?" list, under a line. */
export const LEAD_WORK = "FaithTech Lead";

/** "What do you do?": one choice from a dropdown. Shared by Welcome and My Profile. */
export default function WorkFields({ options, value = [] }: { options: string[]; value?: string[] }) {
  const current = value[0] ?? "";
  const list = options.filter((o) => o !== LEAD_WORK);
  // Keep an answer someone gave before (typed, or a choice an admin later removed).
  const kept = current && current !== LEAD_WORK && !list.includes(current) ? [current] : [];
  return (
    <label>
      What do you do?
      <select name="work" defaultValue={current}>
        <option value="">Choose one</option>
        {[...list, ...kept].map((o) => <option key={o} value={o}>{o}</option>)}
        <option disabled value="__line__">──────────</option>
        <option value={LEAD_WORK}>{LEAD_WORK}</option>
      </select>
    </label>
  );
}
