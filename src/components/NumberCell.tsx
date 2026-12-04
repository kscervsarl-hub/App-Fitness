import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { formatNumber, parseNumberInput } from '../lib/utils';
import { cx } from './ui';

/**
 * Champ numérique tolérant la virgule décimale (« 42,5 »).
 * Garde le texte saisi localement pour ne pas « manger » la virgule en cours de frappe.
 */
export function NumberCell({
  value,
  onCommit,
  className,
  decimals = 2,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number | null;
  onCommit: (v: number | null) => void;
  decimals?: number;
}) {
  const fmt = (v: number | null) => (v === null ? '' : formatNumber(v, decimals).replace(/\s/g, ''));
  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);
  /** Dernière valeur issue de la frappe : sert à distinguer une modification venue d'ailleurs. */
  const typed = useRef<number | null | undefined>(undefined);

  useLayoutEffect(() => {
    // Valeur changée par un autre moyen (boutons −/+, préremplissage) : on l'affiche même si le
    // champ a le focus (sur iPhone, toucher un bouton ne retire pas le focus du champ).
    if (!focused.current || value !== typed.current) setText(fmt(value));
  }, [value]);

  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="next"
      value={text}
      onFocus={(e) => {
        focused.current = true;
        e.currentTarget.select();
      }}
      onBlur={() => {
        focused.current = false;
        typed.current = undefined;
        setText(fmt(value));
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '');
        setText(t);
        const n = parseNumberInput(t);
        typed.current = n;
        if (n !== value) onCommit(n);
      }}
      className={cx(
        'tabular h-11 w-full min-w-0 rounded-xl border border-line bg-surface-2 px-2 text-center text-base font-semibold placeholder:font-normal placeholder:text-muted/60 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/25',
        className,
      )}
      {...rest}
    />
  );
}
