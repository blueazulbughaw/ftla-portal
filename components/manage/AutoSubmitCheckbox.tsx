"use client";

/**
 * A checkbox that saves its form as soon as it is ticked or unticked. `form` ties it to a form
 * elsewhere on the page by id, so checkboxes in different table columns can save together.
 */
export default function AutoSubmitCheckbox({ name, defaultChecked, label, disabled, form, value }: { name: string; defaultChecked: boolean; label: string; disabled?: boolean; form?: string; value?: string }) {
  return (
    <input
      type="checkbox"
      name={name}
      value={value}
      form={form}
      defaultChecked={defaultChecked}
      aria-label={label}
      disabled={disabled}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    />
  );
}
