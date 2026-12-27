import { useEffect, useState } from 'react';
import { ask, notify, toast } from '../Dialog';
import Icon from '../Icon';
import { dayOf, formatKc, nextId, parseAmount } from '../logic';
import { dayLong } from '../offers';
import {
  type Combo, type ComboResult, type Finder, type OwnRate, type Plan, type PlanRow, type RowResult, CUSTOM, EXAMPLE, FINDER, MAX_ACCOUNTS, PERIODS, SAVINGS, SKIP, TAX,
  bestCombo, comboName, comboResult, findAccount, findBest, findVariant, formatRate, newRowId, ownRates, parseRate, sameRows, tiersText,
} from '../savings';
import RateInfo, { BankLinks } from '../RateInfo';
import { SubScreen } from '../Shell';
import { update, useData } from '../store';

const kc = (n: number) => formatKc(Math.round(n));

/** A number field that keeps what was typed and reports the value; an empty or unreadable one counts as `undefined`. */
function NumField({ label, value, parse, placeholder, onChange }: {
  label: string; value: number | undefined; parse: (s: string) => number | null; placeholder?: string; onChange: (n: number | undefined) => void;
}) {
  const show = (n: number | undefined) => (n == null ? '' : n.toLocaleString('cs-CZ', { maximumFractionDigits: 2 }));
  const [text, setText] = useState(() => show(value));
  const [seen, setSeen] = useState(value);
  // Changed from outside (e.g. "Put the rest here"): show the new value.
  if ((value ?? 0) !== (seen ?? 0)) { setSeen(value); setText(show(value)); }
  const read = (s: string) => parse(s.replace(/[.,]\s*$/, '')); // '4,' on the way to '4,5'
  const bad = text.trim() !== '' && read(text) == null;
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="input" inputMode="decimal" value={text} placeholder={placeholder} aria-invalid={bad || undefined}
        onChange={(e) => { const n = read(e.target.value) ?? undefined; setText(e.target.value); setSeen(n); onChange(n); }}
        onBlur={() => { if (!bad) setText(show(value)); }}
      />
      {bad && <span className="field-error">Enter a number.</span>}
    </label>
  );
}
const amount = (s: string) => { const n = parseAmount(s, true); return n != null && n >= 0 ? n : null; };

function Row({ r, taken, res, left, onChange, onRemove }: {
  r: PlanRow; taken: Set<string>; res: RowResult | null; left: number; onChange: (r: PlanRow) => void; onRemove?: () => void;
}) {
  const a = findAccount(r.account);
  const v = findVariant(a, r.variant);
  const custom = r.account === CUSTOM;
  const setCustom = (x: PlanRow['custom']) => onChange({ ...r, custom: { ...r.custom, ...x } });
  return (
    <div className="combo-row">
      <div className="combo-pick">
        <select className="input" aria-label="Account" value={a || custom ? r.account : ''} onChange={(e) => onChange({ id: r.id, amount: r.amount, account: e.target.value })}>
          {!a && !custom && <option value="" disabled>{r.account ? 'No longer listed: choose another' : 'Choose an account…'}</option>}
          {SAVINGS.accounts.map((x) => <option key={x.id} value={x.id} disabled={x.id !== r.account && taken.has(x.id)}>{x.bank} · {x.product}</option>)}
          <option value={CUSTOM}>My own rate…</option>
        </select>
        {onRemove && <button className="icon-btn small" aria-label="Remove this account" onClick={onRemove}><Icon name="close" size={18} /></button>}
      </div>
      {a && a.variants.length > 1 && (
        <select className="input" aria-label={`Conditions at ${a.bank}`} value={v!.id} onChange={(e) => onChange({ ...r, variant: e.target.value })}>
          {a.variants.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      )}
      {custom && (
        <>
          <label className="field"><span className="field-label">Name (optional)</span>
            <input className="input" value={r.custom?.name ?? ''} onChange={(e) => setCustom({ name: e.target.value })} /></label>
          <div className="row three">
            <NumField label="% p.a." value={r.custom?.rate} parse={parseRate} onChange={(rate) => setCustom({ rate })} />
            <NumField label="Up to (Kč)" value={r.custom?.upTo} parse={amount} placeholder="No limit" onChange={(upTo) => setCustom({ upTo })} />
            <NumField label="% above" value={r.custom?.above} parse={parseRate} placeholder="0" onChange={(above) => setCustom({ above })} />
          </div>
        </>
      )}
      <NumField label="Amount (Kč)" value={r.amount || undefined} parse={amount} placeholder="0" onChange={(n) => onChange({ ...r, amount: n ?? 0 })} />
      {left > 0 && <button className="link rest" onClick={() => onChange({ ...r, amount: r.amount + left })}>Put the remaining {formatKc(left)} here</button>}
      {res && r.amount > 0 && <p className="combo-net"><span>Net gain</span><strong>{kc(res.net)}</strong></p>}
      {res && !custom && (
        <div className="combo-info">
          {res.phases.map(({ phase, from }, i) => (
            <p key={i}>{res.phases.length > 1 && <strong>{i ? `From ${dayLong(from)}: ` : 'At first: '}</strong>}{tiersText(phase.tiers)}{phase.assumed && <em> {phase.assumed}</em>}</p>
          ))}
          {a && <RateInfo a={a} links />}
          {v!.conditions.length > 0 && <ul>{v!.conditions.map((c) => <li key={c}>{c}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}

function ComboCard({ c, i, p, res, best, bestNet, onChange, onCopy, onRemove }: {
  c: Combo; i: number; p: Plan; res: ComboResult; best: boolean; bestNet: number | null;
  onChange: (c: Combo) => void; onCopy: () => void; onRemove?: () => void;
}) {
  const setRow = (r: PlanRow) => onChange({ ...c, rows: c.rows.map((x) => (x.id === r.id ? r : x)) });
  const effort = [res.payments && `${res.payments} card payments`, res.income && `${formatKc(res.income)} received`].filter(Boolean).join(' and ');
  return (
    <section id={`combo-${c.id}`} className={'panel combo' + (best ? ' best' : '')} aria-label={comboName(i)}>
      <div className="panel-head">
        <h2>{comboName(i)}</h2>
        {best ? <span className="chip ok">Earns the most</span>
          : res.complete && bestNet != null && res.net < bestNet ? <span className="chip neutral">{kc(bestNet - res.net)} less than the best</span> : null}
      </div>
      <div className="facts">
        <div className="fact"><span>Net gain</span><strong>{kc(res.net)}</strong><small>{formatRate(res.rate)} p.a. after tax</small></div>
        <div className="fact"><span>Before tax</span><strong>{kc(res.gross)}</strong><small>tax {kc(res.tax)}</small></div>
      </div>
      {effort && <p>Needs {effort} a month, all banks together.</p>}
      {res.left > 0 && <p className="banner warn">{formatKc(res.left)} still to allocate: it earns nothing here, and this combination isn’t compared yet.</p>}
      {res.left < 0 && <p className="banner warn" role="alert">{formatKc(-res.left)} more than the total. Lower an amount to compare this combination.</p>}
      {c.rows.map((r, k) => (
        <Row key={r.id} r={r} res={res.rows[k]!} left={res.left} taken={new Set(c.rows.map((x) => x.account))}
          onChange={setRow} onRemove={c.rows.length > 1 ? () => onChange({ ...c, rows: c.rows.filter((x) => x.id !== r.id) }) : undefined} />
      ))}
      <button className="secondary flat" onClick={() => onChange({ ...c, rows: [...c.rows, { id: newRowId(c), account: '', amount: Math.max(0, res.left) }] })}><Icon name="plus" />Add an account</button>
      <div className="row two">
        <button className="secondary flat" onClick={onCopy} aria-label={`Copy ${comboName(i)}`}>Copy</button>
        <button className="secondary flat danger-text" disabled={!onRemove} onClick={onRemove} aria-label={`Delete ${comboName(i)}`}>Delete</button>
      </div>
      {p.total === 0 && <p>Enter the total above first.</p>}
    </section>
  );
}

function FinderPanel({ f, own, total, onChange, onFind }: { f: Finder; own: OwnRate[]; total: number; onChange: (f: Finder) => void; onFind: () => void }) {
  const skipped = [...SAVINGS.accounts.map((a) => a.id), ...own.map((o) => o.key)].filter((k) => f.use[k] === SKIP).length;
  return (
    <section className="panel">
      <h2>Find the best split</h2>
      <div className="field">
        <span className="field-label">Accounts at most</span>
        <div className="segmented" role="group" aria-label="Accounts at most">
          {Array.from({ length: MAX_ACCOUNTS }, (_, i) => i + 1).map((n) => <button key={n} aria-pressed={f.max === n} onClick={() => onChange({ ...f, max: n })}>{n}</button>)}
        </div>
      </div>
      <div className="row two">
        <NumField label="Card payments a month" value={f.payments} parse={amount} placeholder="Any number" onChange={(payments) => onChange({ ...f, payments })} />
        <NumField label="Income a month (Kč)" value={f.income} parse={amount} placeholder="Any amount" onChange={(income) => onChange({ ...f, income })} />
      </div>
      <p>The most you can spread over all the banks. Leave empty for no limit.</p>
      <details className="finder-banks">
        <summary>Banks and what you can meet{skipped > 0 && ` · ${skipped} left out`}</summary>
        {SAVINGS.accounts.map((a) => (
          <div key={a.id} className="field">
            <RateInfo a={a}><span className="field-label">{a.bank} · {a.product}</span></RateInfo>
            <select className="input" aria-label={`${a.bank} · ${a.product}`} value={f.use[a.id] === SKIP ? SKIP : findVariant(a, f.use[a.id])!.id} onChange={(e) => onChange({ ...f, use: { ...f.use, [a.id]: e.target.value } })}>
              {a.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              <option value={SKIP}>Don’t use this account</option>
            </select>
          </div>
        ))}
        {own.map((o) => (
          <label key={o.key} className="field">
            <span className="field-label">{o.label}</span>
            <select className="input" value={f.use[o.key] === SKIP ? SKIP : 'use'} onChange={(e) => onChange({ ...f, use: { ...f.use, [o.key]: e.target.value } })}>
              <option value="use">Use my own rate</option>
              <option value={SKIP}>Don’t use this rate</option>
            </select>
          </label>
        ))}
      </details>
      <p>{own.length > 0
        ? `Also considers your own ${own.length === 1 ? 'rate' : `${own.length} rates`} from the combinations below, counted as needing no card payments or income.`
        : 'To include another bank, add it to a combination with “My own rate…”.'}</p>
      <button className="primary" disabled={!(total > 0)} onClick={onFind}>Find the best split</button>
    </section>
  );
}

export default function Savings() {
  const d = useData();
  const p = d.savings ?? EXAMPLE;
  const today = dayOf(new Date());
  const set = (fn: (p: Plan) => Plan) => update((x) => ({ ...x, savings: fn(x.savings ?? EXAMPLE) }));
  const results = p.combos.map((c) => comboResult(c, p, today));
  const best = bestCombo(results);
  const used = SAVINGS.accounts.filter((a) => p.combos.some((c) => c.rows.some((r) => r.account === a.id)));
  const finder = p.finder ?? FINDER;
  const own = ownRates(p.combos);
  const [goTo, setGoTo] = useState<number | null>(null); // a combination to scroll to once it is on screen
  useEffect(() => {
    if (goTo == null) return;
    document.getElementById(`combo-${goTo}`)?.scrollIntoView({ block: 'start' });
    setGoTo(null);
  }, [goTo]);
  const find = () => {
    const rows = findBest(p, finder, today, own);
    if (!rows) return notify('No account fits these limits. Allow more card payments or income, or more banks.');
    const same = p.combos.findIndex((c) => sameRows(c.rows, rows));
    if (same >= 0) {
      setGoTo(p.combos[same]!.id);
      return toast(`${comboName(same)} is already the best split.`, 'OK', () => {});
    }
    const id = nextId(p.combos);
    set((x) => ({ ...x, combos: [...x.combos, { id, rows }] }));
    setGoTo(id);
    toast(`Added as ${comboName(p.combos.length)}.`, 'Undo', () => set((x) => ({ ...x, combos: x.combos.filter((c) => c.id !== id) })));
  };
  const setCombo = (c: Combo) => set((x) => ({ ...x, combos: x.combos.map((y) => (y.id === c.id ? c : y)) }));
  const add = (rows: PlanRow[]) => set((x) => ({ ...x, combos: [...x.combos, { id: nextId(x.combos), rows }] }));
  const remove = async (c: Combo, i: number) => {
    if (await ask(`Delete ${comboName(i)}?`, 'Delete', true)) set((x) => ({ ...x, combos: x.combos.filter((y) => y.id !== c.id) }));
  };

  return (
    <SubScreen title="Savings calculator" back="/offers">
      {!d.savings && <p className="summary">Here is an example to start from. Change the amounts, banks and conditions to yours.</p>}
      <section className="panel">
        <NumField label="Total savings (Kč)" value={p.total || undefined} parse={amount} placeholder="e.g. 1 000 000" onChange={(n) => set((x) => ({ ...x, total: n ?? 0 }))} />
        <div className="field">
          <span className="field-label">Period in months</span>
          <div className="segmented" role="group" aria-label="Period in months">
            {PERIODS.map((m) => <button key={m} aria-pressed={p.months === m} onClick={() => set((x) => ({ ...x, months: m }))}>{m}</button>)}
          </div>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={!!p.reinvest} onChange={(e) => { const on = e.target.checked; set((x) => ({ ...x, reinvest: on || undefined })); }} />
          <span>Leave the interest on the account, so it earns interest too</span>
        </label>
      </section>

      <FinderPanel f={finder} own={own} total={p.total} onChange={(f) => set((x) => ({ ...x, finder: f }))} onFind={find} />

      {p.combos.length > 1 && (
        <section className="panel">
          <h2>Comparison</h2>
          <ul className="plain compare">
            {p.combos.map((c, i) => {
              const r = results[i]!;
              return (
                <li key={c.id} className={i === best ? 'best' : undefined}>
                  <span className="compare-text"><strong>{comboName(i)}</strong>
                    <span className="muted">{c.rows.map((x) => (x.account === CUSTOM ? x.custom?.name || 'Own rate' : findAccount(x.account)?.bank ?? '?')).join(' + ')}</span></span>
                  <span className="compare-value">{r.complete ? <strong>{kc(r.net)}</strong> : <span className="muted">Not complete</span>}
                    {i === best && <span className="chip ok">Best</span>}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {p.combos.map((c, i) => (
        <ComboCard key={c.id} c={c} i={i} p={p} res={results[i]!} best={i === best} bestNet={best == null ? null : results[best]!.net}
          onChange={setCombo} onCopy={() => add(c.rows)} onRemove={p.combos.length > 1 ? () => remove(c, i) : undefined} />
      ))}
      <button className="primary" onClick={() => add([{ id: 1, account: '', amount: p.total }])}>Add a combination</button>

      {used.length > 0 && (
        <section className="panel">
          <h2>About these rates</h2>
          <p>Checked {dayLong(SAVINGS.updated)}. Always check the bank’s terms before moving money.</p>
          {used.map((a) => (
            <div key={a.id} className="rate-source">
              <strong>{a.bank} · {a.product}</strong>
              <span className="offer-chips">{a.confidence === 'confirmed' ? <span className="chip ok">Confirmed by the bank</span> : <span className="chip tip">From comparison sites</span>}</span>
              {a.notes && <p>{a.notes}</p>}
              <BankLinks a={a} />
            </div>
          ))}
        </section>
      )}
      <p className="legend">
        An estimate: accounts opened today, today’s rates for the whole period except where a change is known, and the conditions met every month.
        Interest is taxed at {TAX * 100} %, which the bank withholds. Account fees and the cost of meeting the conditions are not included.
      </p>
    </SubScreen>
  );
}
