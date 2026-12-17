
import { useProjectStore } from "../../store/projectStore";
import { useTaskStore } from "../../store/taskStore";

const urgencyStyle = (priority) => {
  switch ((priority || "").toLowerCase()) {
    case "critical":
    case "high":
      return "text-red-500";
    case "medium":
      return "text-yellow-600";
    case "low":
      return "text-green-700";
    default:
      return "text-gray-600";
  }
};

const getAssignee = (task) => {
  if (typeof task.assignee === "string") return task.assignee;
  return task.assignee?.fullName || task.assignedTo?.fullName || "Unassigned";
};

export default function BlockedTasks({ sortBy = "priority" }) {
const EMPTY = [];
const activeSprintTasks = useProjectStore((state) => state.activeSprint?.tasks ?? EMPTY);
  const { tasks, isLoading, error } = useTaskStore();



  const taskSource = activeSprintTasks.length > 0 ? activeSprintTasks : tasks;
  const PRIORITY_RANK = { URGENT: 0, CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  const rankOf = (t) => PRIORITY_RANK[(t.priority || "").toString().toUpperCase()] ?? 4;

  const blockedTasks = taskSource
    .filter((t) => (t.status || "").toString().toLowerCase() === "blocked")
    .sort((a, b) => {
      if (sortBy === "priority") return rankOf(a) - rankOf(b);
      if (sortBy === "dueDate") {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === "title") return (a.title || "").localeCompare(b.title || "");
      return 0;
    });

  return (
    <div className="max-w-7xl mx-auto">
      

        {isLoading && (
          <div className="text-center py-12 text-gray-400">Loading blocked tasks...</div>
        )}

        {error && !isLoading && (
          <div className="text-center py-12 text-red-500">{error}</div>
        )}

        {!isLoading && !error && blockedTasks.length === 0 && (
          <div className="text-center py-12 text-gray-400">No blocked tasks — great work! 🎉</div>
        )}

        {!isLoading && blockedTasks.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-gray-400 border-b">
              <tr>
                <th className="text-left py-3">Feature</th>
                <th className="text-left py-3">Status</th>
                <th className="text-left py-3">Priority</th>
                <th className="text-left py-3">Assigned to</th>
              </tr>
            </thead>
            <tbody>
              {blockedTasks.map((task) => (
                <tr key={task.id} className="border-b last:border-b-0 hover:bg-gray-50 transition">
                  <td className="py-5">
                    <div className="flex items-center gap-3">
                      <input type="checkbox" className="w-5 h-5 rounded-full accent-blue-600" readOnly />
                      <span className="text-gray-400 text-sm">{task.id}</span>
                      <span className="text-sm font-medium text-gray-800">{task.title}</span>
                    </div>
                  </td>
                  <td className="py-5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-800">
                      Blocked
                    </span>
                  </td>
                  <td className={`py-5 text-sm font-medium capitalize ${urgencyStyle(task.priority)}`}>
                    {task.priority || "—"}
                  </td>
                  <td className="py-5 text-sm text-gray-600">{getAssignee(task)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </div>
  );
}
