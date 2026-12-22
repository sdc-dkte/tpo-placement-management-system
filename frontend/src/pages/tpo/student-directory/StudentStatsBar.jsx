import { ConsoleMetrics } from "../../../components/console/ConsoleUI";

export default function StudentStatsBar({ total = 0, placed = 0, unplaced = 0 }) {
  const percent = total > 0 ? ((placed / total) * 100).toFixed(1) : "0.0";
  return <ConsoleMetrics items={[
    { label: "Registered students", value: total.toLocaleString(), description: "Students in the institutional roster" },
    { label: "Placed students", value: placed.toLocaleString(), description: total > 0 ? `${percent}% of registered students` : "No students recorded", tone: "success" },
    { label: "Unplaced students", value: unplaced.toLocaleString(), description: "Students without a confirmed placement" },
  ]} />;
}
