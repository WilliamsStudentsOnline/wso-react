import React, { useEffect, useMemo, useRef, useState } from "react";

type ComboboxOption = { value: string; label: string };

type ComboboxProps = {
  id: string;
  label: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  showValue?: boolean;
};

const Combobox = ({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = "Any",
  className = "",
  showValue = false,
}: ComboboxProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find((o) => o.value === value);
  const listId = `${id}-list`;

  const matches = useMemo(() => {
    const q = (query || "").trim().toLowerCase();
    if (!q) return options;
    const starts: ComboboxOption[] = [];
    const contains: ComboboxOption[] = [];
    options.forEach((o) => {
      if (o.value.toLowerCase().startsWith(q)) starts.push(o);
      else if (o.label.toLowerCase().includes(q)) contains.push(o);
    });
    return starts.concat(contains);
  }, [options, query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.children[active] as HTMLElement | undefined;
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openList = () => {
    const idx = matches.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery(null);
  };

  const choose = (option?: ComboboxOption) => {
    if (option) onChange(option.value);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.min(i + 1, matches.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.max(i - 1, 0));
        break;
      case "Home":
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case "End":
        if (open) {
          e.preventDefault();
          setActive(Math.max(matches.length - 1, 0));
        }
        break;
      case "Enter":
        if (open) {
          e.preventDefault();
          choose(matches[active]);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        } else if (value) {
          e.preventDefault();
          onChange("");
        }
        break;
      case "Tab":
        close();
        break;
      default:
        break;
    }
  };

  const selectedText =
    selected && (showValue ? selected.value : selected.label);
  const shownText = query !== null ? query : selectedText || "";

  return (
    <div className={`cp-combo ${className}`.trim()}>
      <label htmlFor={id} className="cp-combo-label">
        {label}
      </label>
      <div
        className={open ? "cp-combo-box cp-combo-box--open" : "cp-combo-box"}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && matches[active] ? `${id}-opt-${active}` : undefined
          }
          placeholder={placeholder}
          value={shownText}
          onFocus={(e) => e.target.select()}
          onClick={() => !open && openList()}
          onBlur={close}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
        />
        {value && (
          <button
            type="button"
            className="cp-combo-clear"
            aria-label={`Clear ${label}`}
            title="Clear"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("");
              setQuery(null);
              if (inputRef.current) inputRef.current.focus();
            }}
          >
            ×
          </button>
        )}
        <span className="cp-combo-caret" aria-hidden="true">
          ▾
        </span>
      </div>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          className="cp-combo-list"
        >
          {matches.length === 0 ? (
            <li className="cp-combo-empty" role="presentation">
              No matches
            </li>
          ) : (
            matches.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={o.value === value}
                className={[
                  "cp-combo-option",
                  i === active ? "cp-combo-option--active" : "",
                  o.value === value ? "cp-combo-option--selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(o);
                }}
              >
                {o.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

export default Combobox;
