const collator = new Intl.Collator('en-PH', { sensitivity: 'base', numeric: true });
const groups = ['Male', 'Female', 'Unspecified'];

export function studentGroup(student) {
  const sex = String(student.sex || '').trim().toLowerCase();
  return sex === 'male' || sex === 'm' ? 'Male' : sex === 'female' || sex === 'f' ? 'Female' : 'Unspecified';
}
export function compareStudentNames(first, second) {
  for (const field of ['lastName', 'firstName', 'middleName', 'nameExtension', 'name', 'lrn', 'studentId']) {
    const difference = collator.compare(String(first[field] || ''), String(second[field] || ''));
    if (difference) return difference;
  }
  return 0;
}
export function sortStudents(students) {
  return students.slice().sort((first, second) => groups.indexOf(studentGroup(first)) - groups.indexOf(studentGroup(second)) || compareStudentNames(first, second));
}
export function groupStudents(items, learner = item => item) {
  return groups.map(label => ({ label, items: items.filter(item => studentGroup(learner(item)) === label).slice().sort((first, second) => compareStudentNames(learner(first), learner(second))) })).filter(group => group.items.length);
}
export function studentRegisterName(student) {
  const given = [student.firstName, student.middleName, student.nameExtension].filter(Boolean).join(' ');
  return student.lastName ? `${student.lastName}${given ? `, ${given}` : ''}` : student.name || given || 'Unnamed student';
}
