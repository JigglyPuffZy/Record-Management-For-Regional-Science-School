import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Clock3, Users, RefreshCw, Check, X, Trash2, Ban } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer.jsx';
import { Card, CardBody, StatCard } from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Select from '../../components/ui/Select.jsx';
import Input from '../../components/ui/Input.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { apiPost } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatClassLabel } from '../../lib/utils.js';
import { isAccountBanned, accountDisplayStatus, ACCOUNT_LISTS, accountStatusLabel, accountListStatus, accountListCounts } from '../../lib/accountStatus.js';
import { groupStudents, studentGroup, studentRegisterName } from '../../lib/studentOrder.js';
import StudentGroupTabs from '../../components/ui/StudentGroupTabs.jsx';

const date = value => value ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const tone = status => status === 'approved' ? 'emerald' : ['rejected', 'banned'].includes(status) ? 'rose' : 'amber';

export default function AdminPortal({ view }) {
  const toast = useToast();
  const location = useLocation();
  const notificationId = new URLSearchParams(location.search).get('registration');
  const filterStatus = view === 'registrations' && notificationId ? 'pending' : accountListStatus(location.search, view === 'registrations' ? 'pending' : 'all');
  const [data, setData] = useState({ accounts: [], classes: [], subjects: [], assignments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [role, setRole] = useState('all');
  const [sexFilter, setSexFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState('approved');
  const [classId, setClassId] = useState('');
  const [subjectIds, setSubjectIds] = useState([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [accessChange, setAccessChange] = useState(null);
  const [accessNote, setAccessNote] = useState('');
  const [accessBusy, setAccessBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await apiPost('/api/admin', { action: 'list' })); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load, location.key]);
  useEffect(() => {
    if (view === 'registrations' && notificationId) { setRole('all'); setSexFilter('all'); setQuery(''); }
  }, [view, notificationId]);
  useEffect(() => {
    if (view === 'registrations' && notificationId && !loading) document.getElementById(`registration-${notificationId}`)?.scrollIntoView({ block: 'center' });
  }, [view, notificationId, loading, role, filterStatus, query]);
  function review(account, value) {
    setSelected(account); setDecision(value); setClassId(account.details.classId || ''); setSubjectIds([]); setNote('');
  }
  async function submit(event) {
    event.preventDefault(); setSaving(true);
    try {
      await apiPost('/api/admin', { action: 'review', accountId: selected.id, decision, classId, subjectIds, note });
      window.dispatchEvent(new Event('admin-accounts-updated'));
      setSelected(null); toast.success(decision === 'approved' ? 'Account approved. They can now sign in.' : 'Registration declined.'); await load();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  }
  async function confirmDelete() {
    setDeleteBusy(true);
    try {
      await apiPost('/api/admin', { action: 'delete', accountId: deleting.id });
      window.dispatchEvent(new Event('admin-accounts-updated'));
      setDeleting(null); toast.success('Account deleted.'); await load();
    } catch (err) { toast.error(err.message); }
    finally { setDeleteBusy(false); }
  }
  function changeAccess(account) {
    setAccessChange({ account, action: isAccountBanned(account) ? 'unban' : 'ban' }); setAccessNote('');
  }
  async function submitAccessChange(event) {
    event.preventDefault(); setAccessBusy(true);
    try {
      await apiPost('/api/admin', { action: accessChange.action, accountId: accessChange.account.id, note: accessNote });
      window.dispatchEvent(new Event('admin-accounts-updated'));
      toast.success(accessChange.action === 'ban' ? 'Account banned. Existing sessions are blocked.' : 'Ban cleared. The user can sign in again.');
      setAccessChange(null); await load();
    } catch (err) { toast.error(err.message); }
    finally { setAccessBusy(false); }
  }
  const managed = data.accounts.filter(account => ['teacher', 'student'].includes(account.role));
  const pending = managed.filter(account => accountDisplayStatus(account) === 'pending');
  const scoped = managed.filter(account => (role === 'all' || account.role === role) && `${account.name} ${account.email} ${account.identifier}`.toLowerCase().includes(query.toLowerCase()));
  const counts = accountListCounts(scoped);
  const totals = accountListCounts(managed);
  const filtered = scoped.filter(account => filterStatus === 'all' || accountDisplayStatus(account) === filterStatus);
  const titles = { dashboard: 'Admin overview', registrations: filterStatus === 'all' ? 'Registration directory' : `${accountStatusLabel(filterStatus)} registrations`, accounts: filterStatus === 'all' ? 'Account management' : `${accountStatusLabel(filterStatus)} accounts` };
  const learnerForAccount = account => ({ ...account.details, studentId: account.linked_id, lrn: account.identifier, name: account.name });
  const studentAccounts = filtered.filter(account => account.role === 'student');
  const teacherAccounts = filtered.filter(account => account.role === 'teacher');
  const studentGroups = groupStudents(studentAccounts.filter(account => sexFilter === 'all' || studentGroup(learnerForAccount(account)) === sexFilter), learnerForAccount);
  function accountCard(account) {
    const cls = data.classes.find(c => c.id === (account.details.approvedClassId || account.details.classId));
    const assignments = data.assignments.filter(a => a.teacher_id === account.linked_id);
    return <Card key={account.id} id={`registration-${account.id}`} className={notificationId === account.id ? 'scroll-mt-28 ring-2 ring-brand-500' : ''}><CardBody>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-bold text-slate-900">{account.role === 'student' ? studentRegisterName(learnerForAccount(account)) : account.name}</h2><p className="break-all text-sm text-slate-500">{account.email}</p></div><div className="flex gap-2"><Badge tone="slate">{account.role}</Badge><Badge tone={tone(accountDisplayStatus(account))}>{accountStatusLabel(accountDisplayStatus(account))}</Badge></div></div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-xs text-slate-500">{account.role === 'teacher' ? 'Teacher ID' : 'LRN'}</dt><dd className="font-semibold">{account.identifier.toUpperCase()}</dd></div><div><dt className="text-xs text-slate-500">{account.status === 'approved' ? 'Confirmed section' : 'Requested section'}</dt><dd>{cls ? formatClassLabel(cls.grade_level, cls.section) : 'Existing account'}</dd></div><div><dt className="text-xs text-slate-500">Submitted</dt><dd>{date(account.created_at)}</dd></div></dl>
      {account.details.position && <p className="mt-3 text-sm text-slate-600">Position: {account.details.position}</p>}
      {account.details.registrationSource === 'teacher' && <p className="mt-3 text-sm font-medium text-brand-700">Submitted by teacher: {account.details.submittedByName}</p>}
      {account.role === 'student' && account.details.birthdate && <p className="mt-3 text-sm text-slate-600">Birthdate: {account.details.birthdate} · Sex: {account.details.sex}</p>}
      {account.details.verification && <div className="mt-4 rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-slate-500">Verification details</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{account.details.verification}</p></div>}
      {account.status === 'pending' ? <div className="mt-4 flex flex-wrap gap-2"><Button icon={Check} onClick={() => review(account, 'approved')}>Review &amp; approve</Button><Button variant="secondary" icon={X} onClick={() => review(account, 'rejected')}>Decline</Button></div> : <div className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600"><p className="whitespace-pre-wrap break-words">{account.review_note}</p>{account.reviewed_at && <p className="mt-1 text-xs">Reviewed {date(account.reviewed_at)} by {data.accounts.find(a => a.id === account.reviewed_by)?.name || 'Administrator'}</p>}{assignments.length > 0 && <p className="mt-2">Subjects: {assignments.map(a => data.subjects.find(s => s.id === a.subject_id)?.name || a.subject_id).join(', ')}</p>}</div>}
      {account.details.accessRestriction && <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
        <p className="font-semibold">{isAccountBanned(account) ? 'Account banned' : 'Ban cleared'} · {date(account.details.accessRestriction.changedAt)}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{account.details.accessRestriction.reason}</p>
      </div>}
      {Array.isArray(account.details.accessHistory) && account.details.accessHistory.length > 0 && <details className="mt-3 text-sm text-slate-600"><summary className="cursor-pointer font-medium">Access change history</summary><ul className="mt-2 space-y-2">{account.details.accessHistory.slice().reverse().map((item, index) => <li key={`${item.changedAt}:${index}`} className="rounded-lg border border-slate-200 p-2"><strong>{item.action === 'ban' ? 'Banned' : 'Unbanned'}</strong> · {date(item.changedAt)}<p className="whitespace-pre-wrap break-words">{item.reason}</p><p className="text-xs">By {data.accounts.find(actor => actor.id === item.changedBy)?.name || 'Administrator'}</p></li>)}</ul></details>}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {account.status === 'approved' && account.linked_id && <Button variant={isAccountBanned(account) ? 'secondary' : 'danger'} size="sm" icon={isAccountBanned(account) ? ShieldCheck : Ban} onClick={() => changeAccess(account)}>{isAccountBanned(account) ? 'Unban account' : 'Ban account'}</Button>}
        <Button variant="secondary" size="sm" icon={Trash2} onClick={() => setDeleting(account)}>Delete account</Button>
      </div>
    </CardBody></Card>;
  }
  return <PageContainer title={titles[view]} icon={ShieldCheck} description="Verify school identities and control who can access learner records." actions={<Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button>}>
    <div className="mb-6 rounded-2xl border border-brand-200 bg-brand-50 p-5"><p className="font-semibold text-brand-900">Administrator workspace</p><p className="mt-1 text-sm text-brand-800">Confirm teachers with school personnel records and students with enrollment records before approval. Teachers enter grades in their own portal.</p></div>
    {error && <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-4 text-rose-700">{error}</p>}
    {loading ? <p role="status" className="py-8 text-slate-500">Loading accounts…</p> : view === 'dashboard' ? <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[['pending', Clock3, 'amber'], ['approved', ShieldCheck, 'emerald'], ['rejected', X, 'rose'], ['banned', Ban, 'rose']].map(([status, Icon, color]) => <Link key={status} to={`/admin/accounts?status=${status}`} className="rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"><StatCard label={`${accountStatusLabel(status)} accounts`} value={totals[status]} icon={Icon} tone={color}/></Link>)}
      </div>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Pending registrations</h2><Link to="/admin/registrations" className="text-sm font-semibold text-brand-700 underline">View all</Link></div>
      <div className="space-y-4">{pending.length ? pending.slice(0, 5).map(accountCard) : <Card><CardBody><p className="text-slate-500">No registrations awaiting verification.</p></CardBody></Card>}</div>
    </> : <>
      <nav aria-label="Account lists" className="mb-5 flex flex-wrap gap-2">
        {ACCOUNT_LISTS.map(list => <Link key={list.status} to={`/admin/accounts?status=${list.status}`}
          aria-current={filterStatus === list.status ? 'page' : undefined}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${filterStatus === list.status ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-brand-50'}`}>
          {list.label}<span className={`rounded-full px-2 py-0.5 text-xs ${filterStatus === list.status ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts[list.status]}</span>
        </Link>)}
      </nav>
      <Card className="mb-5"><CardBody className="grid gap-4 sm:grid-cols-2">
        <Input id="account-search" label="Search accounts" placeholder="Name, ID, LRN, or email" value={query} onChange={event => setQuery(event.target.value)}/>
        <Select id="role-filter" label="Role" value={role} onChange={event => setRole(event.target.value)} options={[{ value: 'all', label: 'Teachers & students' }, { value: 'teacher', label: 'Teachers' }, { value: 'student', label: 'Students' }]}/>
      </CardBody></Card>
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{filterStatus === 'all' ? 'All accounts' : `${accountStatusLabel(filterStatus)} accounts`}</h2><p role="status" className="text-sm text-slate-500">{filtered.length} account{filtered.length === 1 ? '' : 's'}</p></div>
      <div className="space-y-6">
        {teacherAccounts.length > 0 && <section className="space-y-4"><h3 className="text-lg font-bold text-slate-900">Teachers ({teacherAccounts.length})</h3>{teacherAccounts.map(accountCard)}</section>}
        {role !== 'teacher' && studentAccounts.length > 0 && <section>
          <h3 className="mb-3 text-lg font-bold text-slate-900">Students ({studentAccounts.length})</h3>
          <StudentGroupTabs students={studentAccounts.map(learnerForAccount)} value={sexFilter} onChange={setSexFilter}/>
          <div className="space-y-6">{studentGroups.length ? studentGroups.map(group => <section key={group.label} className="space-y-4 rounded-2xl border border-brand-100 bg-brand-50/40 p-4"><h4 className="text-lg font-bold text-brand-900">{group.label} students ({group.items.length})</h4>{group.items.map(accountCard)}</section>) : <Card><CardBody><p className="text-slate-500">No students in this group.</p></CardBody></Card>}</div>
        </section>}
        {!filtered.length && <Card><CardBody><p className="text-slate-500">No accounts found in this list.</p></CardBody></Card>}
      </div>
    </>}
    <Modal open={!!selected} onClose={() => !saving && setSelected(null)} title={decision === 'approved' ? 'Verify and approve account' : 'Decline registration'}>
      {selected && <form onSubmit={submit} className="space-y-5"><p className="text-sm"><strong>{selected.name}</strong> · {selected.role}<br/>{selected.email}</p>
        {decision === 'approved' && <><Select id="review-class" label={selected.role === 'teacher' ? 'Assign teaching section' : 'Confirm enrollment section'} required value={classId} onChange={event => { setClassId(event.target.value); setSubjectIds([]); }} placeholder="Choose a class" options={data.classes.map(cls => ({ value: cls.id, label: `${formatClassLabel(cls.grade_level, cls.section)} (${cls.school_year_id})` }))}/>
          {selected.role === 'teacher' && <fieldset><legend className="mb-2 text-sm font-semibold">Assign subjects</legend><p className="mb-3 text-xs text-slate-500">Already assigned subjects are unavailable.</p><div className="grid gap-2 sm:grid-cols-2">{data.subjects.map(subject => {
            const assigned = data.assignments.some(a => a.class_id === classId && a.subject_id === subject.id && data.accounts.some(account => account.linked_id === a.teacher_id && account.role === 'teacher' && account.status === 'approved'));
            return <label key={subject.id} className={`flex items-center gap-2 rounded-lg border p-2 text-sm ${assigned ? 'text-slate-400' : ''}`}><input type="checkbox" disabled={assigned} checked={subjectIds.includes(subject.id)} onChange={event => setSubjectIds(prev => event.target.checked ? [...prev, subject.id] : prev.filter(id => id !== subject.id))}/>{subject.name}</label>;
          })}</div></fieldset>}
        </>}
        <div><label htmlFor="review-note" className="mb-2 block text-sm font-semibold">{decision === 'approved' ? 'How did you verify this person?' : 'Reason for declining'}</label><textarea id="review-note" required maxLength={1500} rows={3} value={note} onChange={event => setNote(event.target.value)} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder={decision === 'approved' ? 'e.g. Confirmed with the registrar / personnel office.' : 'Explain why the registration could not be verified.'}/></div>
        <p className="text-xs text-slate-500">This decision and your verification note will be recorded.</p>
        <div className="flex flex-wrap gap-2"><Button type="submit" variant={decision === 'approved' ? 'primary' : 'danger'} disabled={saving || (decision === 'approved' && selected.role === 'teacher' && !subjectIds.length)}>{saving ? 'Saving…' : decision === 'approved' ? 'Confirm approval' : 'Confirm decline'}</Button><Button variant="secondary" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button></div>
      </form>}
    </Modal>
    <Modal open={!!accessChange} onClose={() => !accessBusy && setAccessChange(null)} title={accessChange?.action === 'ban' ? 'Ban this account?' : 'Unban this account?'}>
      {accessChange && <form onSubmit={submitAccessChange} className="space-y-4">
        <p className="text-sm"><strong>{accessChange.account.name}</strong> · {accessChange.account.role}<br/>{accessChange.account.email}</p>
        <p className="text-sm text-slate-600">{accessChange.action === 'ban' ? 'This blocks sign-in and existing sessions. Academic profiles, classes, and grades are preserved.' : 'This restores login access to the approved account. The user must sign in again.'}</p>
        <div><label htmlFor="access-change-note" className="mb-2 block text-sm font-semibold">Reason for {accessChange.action === 'ban' ? 'banning' : 'restoring access'}</label><textarea id="access-change-note" required maxLength={1500} rows={3} value={accessNote} onChange={event => setAccessNote(event.target.value)} disabled={accessBusy} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div>
        <p className="text-xs text-slate-500">Your reason and administrator identity will be recorded.</p>
        <div className="flex gap-2"><Button type="submit" variant={accessChange.action === 'ban' ? 'danger' : 'primary'} disabled={accessBusy || !accessNote.trim()}>{accessBusy ? 'Saving…' : accessChange.action === 'ban' ? 'Confirm ban' : 'Confirm unban'}</Button><Button variant="secondary" disabled={accessBusy} onClick={() => setAccessChange(null)}>Cancel</Button></div>
      </form>}
    </Modal>
    <ConfirmDialog
      open={!!deleting}
      onClose={() => !deleteBusy && setDeleting(null)}
      onConfirm={confirmDelete}
      loading={deleteBusy}
      variant="danger"
      title="Delete this account?"
      confirmLabel="Delete account"
      message={deleting ? `This permanently removes ${deleting.name}'s login (${deleting.role}). Academic records are retained. This login account cannot be restored from this page.` : ''}
    />
  </PageContainer>;
}
