import Accounts, { AccountEdit } from './screens/Accounts';
import Banks from './screens/Banks';
import GoalEdit from './screens/GoalEdit';
import Goals from './screens/Goals';
import History from './screens/History';
import Month from './screens/Month';
import Offers, { OfferDetail } from './screens/Offers';
import Recovery from './screens/Recovery';
import Savings from './screens/Savings';
import Settings from './screens/Settings';
import { isMonth, monthOf } from './logic';
import { useRoute } from './route';
import { useUnreadable } from './store';

export default function App() {
  const { path, params } = useRoute();
  const unreadable = useUnreadable();
  if (unreadable) return <Recovery data={unreadable} />;
  const m = params.get('m');
  const month = isMonth(m) ? m : monthOf(new Date());
  const goal = path.match(/^\/goal\/(new|\d+)$/)?.[1];
  if (goal) return <GoalEdit key={path + (params.get('offer') ?? '')} id={goal === 'new' ? null : Number(goal)} month={month} offer={params.get('offer')} />;
  const offer = path.match(/^\/offer\/([a-z0-9-]+)$/)?.[1];
  if (offer) return <OfferDetail key={offer} id={offer} />;
  const account = path.match(/^\/account\/(new|\d+)$/)?.[1];
  if (account) return <AccountEdit key={path} id={account === 'new' ? null : Number(account)} />;
  if (path === '/history') return <History />;
  if (path === '/goals') return <Goals />;
  if (path === '/accounts') return <Accounts />;
  if (path === '/offers') return <Offers params={params} />;
  if (path === '/banks') return <Banks />;
  if (path === '/savings') return <Savings />;
  if (path === '/settings') return <Settings />;
  return <Month month={month} />;
}
