import { studentGroup } from '../../lib/studentOrder.js';

export default function StudentGroupTabs({ students, value, onChange }) {
  const tabs = [
    { value: 'all', label: 'All students', count: students.length },
    ...['Male', 'Female', 'Unspecified'].map(group => ({ value: group, label: group, count: students.filter(student => studentGroup(student) === group).length })),
  ].filter(tab => tab.value !== 'Unspecified' || tab.count > 0);

  return <div role="group" aria-label="Student groups" className="mb-4 flex flex-wrap gap-2">
    {tabs.map(tab => <button key={tab.value} type="button" aria-pressed={value === tab.value} onClick={() => onChange(tab.value)}
      className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${value === tab.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-brand-50'}`}>
      {tab.label} <span className="ml-1 tabular-nums">({tab.count})</span>
    </button>)}
  </div>;
}
