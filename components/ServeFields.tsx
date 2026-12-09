import { SERVE_OPTIONS } from "@/lib/serve";

/** The "Ways I can help" checkboxes and the contact-me switch, shared by Welcome and My Settings. */
export default function ServeFields({ serve = [], contact = false }: { serve?: string[]; contact?: boolean }) {
  return (
    <>
      <fieldset className="serve-field">
        <legend>How would you like to help? <span className="soft small">(optional, pick any)</span></legend>
        <div className="chips">
          {SERVE_OPTIONS.map((o) => (
            <label key={o} className="chip check">
              <input type="checkbox" name="serve" value={o} defaultChecked={serve.includes(o)} />
              {o}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="serve-contact">
        <input type="checkbox" name="contact_to_volunteer" defaultChecked={contact} />
        <span>
          <b>Contact me about volunteering</b>
          <span className="soft small">Community leads can reach out when they need help with an event.</span>
        </span>
      </label>
    </>
  );
}
