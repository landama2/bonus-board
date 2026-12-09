import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import { go, leave } from './route';

export type Tab = 'month' | 'history' | 'goals' | 'offers' | 'accounts';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'month', label: 'Month', icon: 'calendar' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'goals', label: 'Goals', icon: 'target' },
  { id: 'offers', label: 'Offers', icon: 'gift' },
  { id: 'accounts', label: 'Accounts', icon: 'card' },
];

/** A top-level screen: big title, optional actions on the right, content, and the tab bar. */
export function TabScreen({ tab, title, actions, children }: { tab: Tab; title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="screen">
      <header className="topbar">
        <h1>{title}</h1>
        <div className="top-actions">
          {actions}
          <button className="icon-btn" aria-label="Settings" onClick={() => go('/settings')}><Icon name="settings" /></button>
        </div>
      </header>
      <main className="content">{children}</main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (t.id === tab ? ' on' : '')} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(`/${t.id}`)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

/** A sub-screen (editor, settings): back arrow and a smaller title. */
export function SubScreen({ title, back, children, footer }: { title: string; back: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="screen">
      <header className="subbar">
        <button className="icon-btn" aria-label="Back" onClick={() => leave(back)}><Icon name="back" /></button>
        <h1>{title}</h1>
      </header>
      <main className="content sub">{children}</main>
      {footer && <div className="bottom-bar">{footer}</div>}
    </div>
  );
}

// Account colours stay clear of the status hues (blue = accent, green = met, amber = behind, red = missed).
export const COLORS = ['#0f766e', '#6b7a1f', '#86198f', '#475569', '#be185d', '#4338ca', '#0369a1', '#7c4a2d'];
export const COLOR_NAMES = ['Teal', 'Olive', 'Plum', 'Slate', 'Rose', 'Indigo', 'Sky', 'Brown'];
// The palette before December 2026, same order: stored accounts map onto the new one.
const OLD = ['#1f4fd1', '#0f8a5f', '#c2410c', '#b42318', '#7c3aed', '#0e7490', '#a16207', '#475467'];
export const accountColor = (c?: string) => COLORS[OLD.indexOf(c ?? '')] ?? c ?? COLORS[3]!;
