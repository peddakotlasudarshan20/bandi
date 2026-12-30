import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { Shell } from './Field.jsx';

const describe = (place) => (place ? [place.name, place.area].filter(Boolean).join(', ') : '');

// Finds any town or village in India while the farmer types. `value` is { id, name, area } or null.
// onChange gives an event-like object, so it works with useForm like the other inputs.
export default function PlaceInput({ label, hint, error, name, value, onChange, placeholder = 'Type a town or village' }) {
  const id = useId();
  const [text, setText] = useState(describe(value));
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [state, setState] = useState('idle');
  const typed = useRef(false);

  // Shows a place chosen somewhere else, such as a quick pick.
  useEffect(() => {
    if (!typed.current) setText(describe(value));
  }, [value]);

  useEffect(() => {
    const query = text.trim();
    if (!typed.current || query.length < 2) return undefined;
    setState('searching');
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { places } = await api(`/places/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        setOptions(places);
        setActive(0);
        setState('done');
      } catch (e) {
        if (e.name !== 'AbortError') setState('failed');
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const send = (place) => onChange({ target: { name, value: place } });
  const choose = (place) => {
    typed.current = false;
    setText(describe(place));
    setOpen(false);
    send(place);
  };
  const onType = (event) => {
    typed.current = true;
    setText(event.target.value);
    setOptions([]);
    setState('idle');
    setOpen(true);
    if (value) send(null);
  };
  const onKeyDown = (event) => {
    if (!open || !options.length) return;
    if (event.key === 'ArrowDown') setActive((active + 1) % options.length);
    else if (event.key === 'ArrowUp') setActive((active - 1 + options.length) % options.length);
    else if (event.key === 'Enter') choose(options[active]);
    else if (event.key === 'Escape') setOpen(false);
    else return;
    event.preventDefault();
  };

  const searching = open && text.trim().length >= 2;
  const note =
    state === 'searching' ? 'Searching…'
    : state === 'failed' ? 'The search did not answer. Try again.'
    : state === 'done' && !options.length ? 'No place found. Check the spelling, or type a bigger town nearby.'
    : null;

  return (
    <Shell id={id} label={label} hint={hint} error={error}>
      <div className="place-input">
        <input
          id={id}
          name={name}
          role="combobox"
          autoComplete="off"
          aria-expanded={searching && options.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={searching && options.length ? `${id}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          placeholder={placeholder}
          value={text}
          onChange={onType}
          onFocus={(e) => { e.target.select(); setOpen(true); }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {searching && (options.length > 0 || note) && (
          <ul className="place-list" id={`${id}-list`} role="listbox" aria-label={label}>
            {options.map((place, i) => (
              <li
                key={place.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                // Runs before the input loses focus, which would close the list.
                onMouseDown={(e) => { e.preventDefault(); choose(place); }}
                onMouseEnter={() => setActive(i)}
              >
                <strong>{place.name}</strong> <span>{place.area}</span>
              </li>
            ))}
            {!options.length && <li className="place-note" role="status">{note}</li>}
          </ul>
        )}
      </div>
    </Shell>
  );
}
