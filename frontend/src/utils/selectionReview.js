// Advisory review of actual responses from existing roster and selection APIs.
// Never overrides the server's decision; bulk submission still validates each row.
export function reviewSelectionRoster(prns, roster, selections) {
  const normalize = value => String(value || "").trim().toUpperCase();
  const students = new Map(roster.map(student => [normalize(student.PRN || student.prn), student]));
  const recorded = new Map(selections.map(selection => [normalize(selection.PRN || selection.prn), selection]));
  return [...new Set(prns.map(normalize))].map(prn => {
    const student = students.get(prn);
    const selection = recorded.get(prn);
    const row = { prn, name: student?.name || selection?.studentName, department: student?.department || selection?.department?.name };
    if (!/^\d{2}[A-Z]{2,4}\d{3,4}$/.test(prn)) return { ...row, status: "BLOCKED", message: "Invalid PRN format for the current selection API." };
    if (selection) return { ...row, status: "RECORDED", message: "Already recorded for this drive." };
    if (!student) return { ...row, status: "BLOCKED", message: "Not found in the latest drive roster. Check the student directory." };
    if (student.isPlaced) return { ...row, status: "BLOCKED", message: "An official selection already exists. This drive cannot record another selection." };
    if (student.isExceptionApproved && student.failedCriteria?.length) return { ...row, status: "BLOCKED", message: "Participation is approved, but backend selection recording does not yet apply eligibility exceptions. Ask the backend team to enable recording for waived criteria." };
    if (!student.isEligible) return { ...row, status: "BLOCKED", message: student.reasons?.join(" ") || "Does not meet the current drive criteria." };
    return { ...row, status: "READY", message: "Eligible in the latest roster. Server validation happens when saving." };
  });
}
