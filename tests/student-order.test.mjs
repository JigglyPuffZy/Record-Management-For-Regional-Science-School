import test from 'node:test';
import assert from 'node:assert/strict';
import { sortStudents, groupStudents, studentRegisterName } from '../src/lib/studentOrder.js';

test('rosters group Male then Female and sort by surname without changing IDs or scores', () => {
  const rows = [
    { studentId: 'F2', sex: 'Female', lastName: 'Zulu', firstName: 'Ana', score: 80 },
    { studentId: 'M2', sex: 'M', lastName: 'Bautista', firstName: 'Ben', score: 91 },
    { studentId: 'F1', sex: 'F', lastName: 'Alvarez', firstName: 'Bea', score: 85 },
    { studentId: 'M1', sex: 'Male', lastName: 'Bautista', firstName: 'Aaron', score: 97 },
    { studentId: 'U1', sex: '', lastName: 'Unknown', score: 75 },
  ];
  const before = structuredClone(rows);
  assert.deepEqual(sortStudents(rows).map(row => row.studentId), ['M1', 'M2', 'F1', 'F2', 'U1']);
  assert.deepEqual(rows, before);
  const groups = groupStudents(rows.map(student => ({ student, score: student.score })), row => row.student);
  assert.deepEqual(groups.map(group => [group.label, group.items.map(row => row.student.studentId)]), [
    ['Male', ['M1', 'M2']], ['Female', ['F1', 'F2']], ['Unspecified', ['U1']],
  ]);
  for (const group of groups) for (const row of group.items) assert.equal(row.score, before.find(item => item.studentId === row.student.studentId).score);
  assert.equal(studentRegisterName({ lastName: 'IBAÑEZ', firstName: 'NIÑO', middleName: 'CRUZ' }), 'IBAÑEZ, NIÑO CRUZ');
  assert.deepEqual(groupStudents([]), []);
});
