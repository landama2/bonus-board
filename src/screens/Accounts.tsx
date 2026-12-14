import { useState } from 'react';
import Icon from '../Icon';
import { ask, notify } from '../Dialog';
import { type Account, type Data, MAIN_CURRENCIES, accountCurrencies, allCurrencies, conditionCurrency, currencyName, isMoney, nextId } from '../logic';
import { go, leave } from '../route';
import { COLORS, accountColor, SubScreen, TabScreen } from '../Shell';
import { update, useData } from '../store';

const usedBy = (d: Data, id: number) => d.goals.filter((g) => g.conditions.some((c) => c.accountId === id));
/** Goals with a money condition on this account in `currency`. */
const usingCurrency = (d: Data, id: number, currency: string) =>
  d.goals.filter((g) => g.conditions.some((c) => c.accountId === id && isMoney(c.kind) && conditionCurrency(c) === currency));

/** Currencies the account holds, as removable chips, plus a picker with CZK, EUR and USD first. */
function Currencies({ value, onAdd, onRemove }: { value: string[]; onAdd: (c: string) => void; onRemove: (c: string) => void }) {
  const rest = allCurrencies().filter((c) => !MAIN_CURRENCIES.includes(c) && !value.includes(c));
  const option = (c: string) => <option key={c} value={c}>{c} · {currencyName(c)}</option>;
  return (
    <div className="field">
      <span className="field-label">Currencies {value.length > 1 && '(first is the main one)'}</span>
      <div className="pills">
        {value.map((c) => (
          <button key={c} aria-pressed="true" aria-label={`Remove ${currencyName(c)}`} title={currencyName(c)} disabled={value.length === 1} onClick={() => onRemove(c)}>
            {c}{value.length > 1 && <Icon name="close" size={14} />}
          </button>
        ))}
      </div>
      <select className="input" value="" aria-label="Add a currency" onChange={(e) => e.target.value && onAdd(e.target.value)}>
        <option value="">Add a currency…</option>
        {MAIN_CURRENCIES.filter((c) => !value.includes(c)).map(option)}
        {rest.length > 0 && <optgroup label="More currencies">{rest.map(option)}</optgroup>}
      </select>
    </div>
  );
}

export default function Accounts() {
  const d = useData();
  const row = (a: Account) => {
    const n = usedBy(d, a.id).length;
    return (
      <button className="row-card" key={a.id} onClick={() => go(`/account/${a.id}`)}>
        <span className="swatch" style={{ background: accountColor(a.color) }}><Icon name="card" /></span>
        <span className="text">
          <span className="name">{a.name}</span>
          <span className="sub">{[a.bank, accountCurrencies(a).join(', '), n ? `${n} ${n === 1 ? 'goal' : 'goals'}` : 'No goals'].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
    );
  };
  const active = d.accounts.filter((a) => !a.archived);
  const archived = d.accounts.filter((a) => a.archived);
  return (
    <TabScreen tab="accounts" title="Accounts">
      {d.accounts.length === 0 && <p className="empty">No cards or accounts yet. Tap + to add the ones your bank goals are about.</p>}
      {active.map(row)}
      {archived.length > 0 && <h2 className="section-label">Archived</h2>}
      {archived.map(row)}
      <button className="fab" aria-label="Add a card or account" onClick={() => go('/account/new')}><Icon name="plus" size={28} /></button>
    </TabScreen>
  );
}

export function AccountEdit({ id }: { id: number | null }) {
  const d = useData();
  const existing = id != null ? d.accounts.find((a) => a.id === id) : undefined;
  const [a, setA] = useState<Account>(() => existing ?? { id: 0, name: '', color: COLORS[d.accounts.length % COLORS.length] });
  const [error, setError] = useState<string | null>(null);
  if (id != null && !existing) return <SubScreen title="Account" back="/accounts"><p className="empty">This account no longer exists.</p></SubScreen>;

  const save = () => {
    const next = { ...a, name: a.name.trim(), bank: a.bank?.trim() || undefined, currencies: accountCurrencies(a) };
    if (!next.name) return setError('Give it a name, e.g. “ČSOB Visa”.');
    update((x) => existing
      ? { ...x, accounts: x.accounts.map((y) => (y.id === next.id ? next : y)) }
      : { ...x, accounts: [...x.accounts, { ...next, id: nextId(x.accounts) }] });
    leave('/accounts');
  };
  const setArchived = (archived: boolean) => {
    update((x) => ({ ...x, accounts: x.accounts.map((y) => (y.id === a.id ? { ...y, archived: archived || undefined } : y)) }));
    leave('/accounts');
  };
  const currencies = accountCurrencies(a);
  const removeCurrency = (c: string) => {
    const goals = existing ? usingCurrency(d, a.id, c) : [];
    if (goals.length) return notify(`${c} is used by ${goals.map((g) => `“${g.title}”`).join(', ')}. Change those goals first.`);
    setA({ ...a, currencies: currencies.filter((x) => x !== c) });
  };
  const remove = async () => {
    const goals = usedBy(d, a.id);
    if (goals.length) return notify(`“${a.name}” is used by ${goals.map((g) => `“${g.title}”`).join(', ')}. Change or delete those goals first, or archive the account instead.`);
    if (!(await ask(`Delete “${a.name}” and everything logged on it?`, 'Delete', true))) return;
    update((x) => ({ ...x, accounts: x.accounts.filter((y) => y.id !== a.id), entries: x.entries.filter((e) => e.accountId !== a.id) }));
    go('/accounts');
  };

  return (
    <SubScreen title={existing ? 'Edit account' : 'New card or account'} back="/accounts" footer={<button className="primary" onClick={save}>Save</button>}>
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={a.name} placeholder="e.g. ČSOB Visa, Air Bank account" onChange={(e) => setA({ ...a, name: e.target.value })} />
      </label>
      <label className="field">
        <span className="field-label">Bank (optional)</span>
        <input className="input" value={a.bank ?? ''} placeholder="e.g. ČSOB" onChange={(e) => setA({ ...a, bank: e.target.value })} />
      </label>
      <Currencies value={currencies} onAdd={(c) => setA({ ...a, currencies: [...currencies, c] })} onRemove={removeCurrency} />
      <div className="field">
        <span className="field-label">Colour</span>
        <div className="colors" role="radiogroup" aria-label="Colour">
          {COLORS.map((c) => (
            <button key={c} role="radio" aria-checked={a.color === c} aria-label={c} style={{ background: c }} onClick={() => setA({ ...a, color: c })}>
              {a.color === c && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {existing && (
        <div className="panel">
          <p>{existing.archived ? 'Archived: hidden when picking an account for a goal.' : 'Archive a card you no longer use: its goals and history stay.'}</p>
          <button className="secondary" onClick={() => setArchived(!existing.archived)}>{existing.archived ? 'Unarchive' : 'Archive'}</button>
          <button className="secondary danger-text" onClick={remove}><Icon name="trash" />Delete</button>
        </div>
      )}
    </SubScreen>
  );
}
