import { useState } from "react";
import { useProjectStore } from "../../store/projectStore";
import { useTaskStore } from "../../store/taskStore";
import ErrorAlert from "../../Components/utils/ErrorAlert";

const urgencyStyle = (priority) => {
  switch ((priority || "").toLowerCase()) {
    case "critical":
    case "high":
    case "urgent":
      return "text-red-500";
    case "medium":
      return "text-yellow-600";
    case "low":
      return "text-green-700";
    default:
      return "text-gray-600";
  }
};
const urgencyLabel = (priority) => {
  switch ((priority || "").toLowerCase()) {
    case "critical":
    case "urgent":
    case "high":
      return "Urgent";
    case "medium":
      return "Moderate";
    case "low":
      return "Low";
    default:
      return priority || "—";
  }
};
const getAssignee = (task) => {
  if (typeof task.assignee === "string") return task.assignee;
  return task.assignee?.fullName || task.assignedTo?.fullName || "Unassigned";
};

export default function BlockedTasks() {
  const EMPTY = [];
  const activeSprintTasks = useProjectStore((state) => state.activeSprint?.tasks ?? EMPTY);
  const { tasks, isLoading, error, getTasks, clearError } = useTaskStore();
  const [dismissed, setDismissed] = useState(false);

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof clearError === "function") {
      clearError();
    }
  };

  const handleRetry = async () => {
    setDismissed(false);
    if (typeof clearError === "function") {
      clearError();
    }
    if (typeof getTasks === "function") {
      try {
        await getTasks({}, 0, true);
      } catch (err) {
        console.error("Blocked task retry failed:", err);
      }
    }
  };

  const taskSource = activeSprintTasks.length > 0 ? activeSprintTasks : tasks;
  const blockedTasks = taskSource.filter(
    (t) => (t.status || "").toString().toLowerCase() === "blocked"
  );
  const showError = Boolean(error) && !isLoading && !dismissed;

  return (
    <div className="max-w-7xl mx-auto">
      {isLoading && (
        <div className="text-center py-12 text-gray-400">Loading blocked tasks...</div>
      )}

      {showError && (
        <div className="my-6">
          <ErrorAlert
            message={typeof error === "string" ? error : error?.message || "Failed to load blocked tasks."}
            type="error"
            onDismiss={handleDismiss}
            actions={[
              {
                label: "Retry",
                onClick: handleRetry,
              },
            ]}
          />
        </div>
      )}

      {!isLoading && !showError && blockedTasks.length === 0 && (
        <div className="text-center py-12 text-gray-400">No blocked tasks — great work! 🎉</div>
      )}

      {!isLoading && !showError && blockedTasks.length > 0 && (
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
             {urgencyLabel(task.priority)}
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