import { useId } from 'react';

export function Shell({ id, label, hint, error, children }) {
  return (
    <div className={error ? 'field has-error' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

const describe = (id, hint, error) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export function Input({ label, hint, error, unit, ...props }) {
  const id = useId();
  const input = (
    <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)} {...props} />
  );
  return (
    <Shell id={id} label={label} hint={hint} error={error}>
      {unit ? <span className="with-unit">{input}<span className="unit">{unit}</span></span> : input}
    </Shell>
  );
}

function toOption(option) {
  const { id, name } = typeof option === 'string' ? { id: option, name: option } : option;
  return <option key={id} value={id}>{name}</option>;
}

// `options` is a list of names, or of { id, name }. With `groupBy`, they are shown under headings.
export function Select({ label, hint, error, options, placeholder, groupBy, ...props }) {
  const id = useId();
  const groups = groupBy && [...new Set(options.map((option) => option[groupBy]))].map((group) => [group, options.filter((option) => option[groupBy] === group)]);
  return (
    <Shell id={id} label={label} hint={hint} error={error}>
      <select id={id} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {groups
          ? groups.map(([name, items]) => <optgroup key={name} label={name}>{items.map(toOption)}</optgroup>)
          : options.map(toOption)}
      </select>
    </Shell>
  );
}
