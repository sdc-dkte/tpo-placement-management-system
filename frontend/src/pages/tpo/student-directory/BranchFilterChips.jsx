import { useMemo } from "react";
import { ConsoleFilterTabs } from "../../../components/console/ConsoleUI";

export default function BranchFilterChips({
  selectedBranch = "ALL",
  onSelectBranch,
  countsByBranch = {},
  departments = [],
  totalCount = 0,
}) {
  const chips = useMemo(() => {
    const allCount =
      totalCount ?? departments.reduce((acc, d) => acc + (d.studentCount || 0), 0);

    const allChip = {
      code: "ALL",
      name: "All Branches",
      short: "All Branches",
      count: allCount,
    };

    if (departments && departments.length > 0) {
      return [
        allChip,
        ...departments.map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          short: d.code,
          count: d.studentCount ?? 0,
        })),
      ];
    }

    return [allChip];
  }, [departments, totalCount]);

  return <div className="min-w-0">
    <ConsoleFilterTabs label="Filter students by department" items={chips.map(dept => ({ key: dept.code, label: dept.short || dept.name, count: countsByBranch[dept.code] ?? dept.count }))} value={selectedBranch} onChange={onSelectBranch} />
  </div>;
}
