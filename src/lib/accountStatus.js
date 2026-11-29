export const isAccountBanned = account => account?.details?.accessRestriction?.banned === true;
export const accountDisplayStatus = account => isAccountBanned(account) ? 'banned' : account.status;

export const ACCOUNT_LISTS = [
  { status: 'all', label: 'All accounts' },
  { status: 'pending', label: 'Pending' },
  { status: 'approved', label: 'Accepted' },
  { status: 'rejected', label: 'Declined' },
  { status: 'banned', label: 'Banned' },
];
export const accountStatusLabel = status => ACCOUNT_LISTS.find(list => list.status === status)?.label || status;
export function accountListStatus(search, fallback = 'all') {
  const requested = new URLSearchParams(search).get('status');
  return ACCOUNT_LISTS.some(list => list.status === requested) ? requested : fallback;
}
export function accountListCounts(accounts) {
  const counts = Object.fromEntries(ACCOUNT_LISTS.map(list => [list.status, 0]));
  for (const account of accounts) {
    if (!['teacher', 'student'].includes(account.role)) continue;
    counts.all += 1;
    const status = accountDisplayStatus(account);
    if (Object.hasOwn(counts, status) && status !== 'all') counts[status] += 1;
  }
  return counts;
}
