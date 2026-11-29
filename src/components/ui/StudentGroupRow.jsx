export default function StudentGroupRow({ label, count, colSpan }) {
  return <tr className="bg-brand-50">
    <th scope="row" colSpan={colSpan} className="border-y border-brand-100 px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-brand-900">
      {label}<span className="ml-2 font-normal normal-case tracking-normal">{count} learner{count === 1 ? '' : 's'}</span>
    </th>
  </tr>;
}
