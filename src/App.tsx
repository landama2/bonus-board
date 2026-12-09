import Accounts, { AccountEdit } from './screens/Accounts';
import GoalEdit from './screens/GoalEdit';
import GoalDetail from './screens/GoalDetail';
import Log from './screens/Log';
import OfferTrack from './screens/OfferTrack';
import History from './screens/History';
import Month from './screens/Month';
import Offers, { OfferDetail } from './screens/Offers';
import Settings from './screens/Settings';
import { isMonth, monthOf } from './logic';
import { useRoute } from './route';

export default function App() {
  const { path, params } = useRoute();
  const m = params.get('m');
  const month = isMonth(m) ? m : monthOf(new Date());
  // Goal detail at /goal/3, its editor at /goal/3/edit, a new one at /goal/new.
  const goal = path.match(/^\/goal\/(new|\d+)(\/edit)?$/);
  if (goal?.[1] === 'new' || goal?.[2]) return <GoalEdit key={path + (params.get('offer') ?? '')} id={goal[1] === 'new' ? null : Number(goal[1])} month={month} offer={params.get('offer')} template={params.get('tpl')} />;
  if (goal) return <GoalDetail key={path} id={Number(goal[1])} month={month} />;
  const track = path.match(/^\/offer\/([a-z0-9-]+)\/track$/)?.[1];
  if (track) return <OfferTrack key={track} id={track} />;
  const offer = path.match(/^\/offer\/([a-z0-9-]+)$/)?.[1];
  if (offer) return <OfferDetail key={offer} id={offer} />;
  const account = path.match(/^\/account\/(new|\d+)$/)?.[1];
  if (account) return <AccountEdit key={path} id={account === 'new' ? null : Number(account)} />;
  if (path === '/rewards' || path === '/history') return <History />;
  if (path === '/accounts') return <Accounts />;
  if (path === '/offers') return <Offers />;
  if (path === '/settings') return <Settings />;
  if (path === '/log') return <Log accountId={Number(params.get('card')) || null} />;
  return <Month month={month} />;
}
