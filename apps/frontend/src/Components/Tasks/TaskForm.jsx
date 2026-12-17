import React from 'react';

export default function TaskForm({
  formData,
  setFormData,
  userOptions = [],
  parentTaskOptions = [],
  sprintOptions = [],
  phaseOptions = [],
  departmentOptions = [],
}) {
  const toggleSelection = (field, value) => {
    setFormData((prev) => {
      const current = prev[field] || [];
      return {
        ...prev,
        [field]: current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value],
      };
    });
  };

  const safeOwnerIds = Array.isArray(formData?.ownerIds)
    ? formData.ownerIds
    : [];
  const safeTeamIds = Array.isArray(formData?.teamIds)
    ? formData.teamIds
    : [];
  const groupedUserOptions = userOptions.reduce((groups, user) => {
    const department = user.department || 'Unassigned department';
    groups[department] = [...(groups[department] || []), user];
    return groups;
  }, {});

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">

      <section className="space-y-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Task details</h3>
          <p className="mt-1 text-xs text-gray-500">Name the work and describe the expected outcome.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Title *
          </label>
          <input
            type="text"
            required
            maxLength={200}
            placeholder="What needs to be done?"
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm h-24"
            maxLength={5000}
            placeholder="Add context, acceptance criteria, or useful links..."
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value })
              }
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">In Review</option>
              <option value="BLOCKED">Blocked</option>
              <option value="DONE">Done</option>
          
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Priority
            </label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
              value={formData.priority}
              onChange={(e) =>
                setFormData({ ...formData, priority: e.target.value })
              }
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Due Date
            </label>
            <input
              type="date"
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
              value={formData.dueDate}
              onChange={(e) =>
                setFormData({ ...formData, dueDate: e.target.value })
              }
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Story Points
            </label>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 5"
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
              value={formData.storyPoints}
              onChange={(e) =>
                setFormData({ ...formData, storyPoints: e.target.value })
              }
            />
          </div>
        </div>

        <label className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={Boolean(formData.isBlocked)}
            onChange={(e) => setFormData({ ...formData, isBlocked: e.target.checked })}
            className="h-4 w-4 accent-blue-800"
          />
          Mark this task as blocked
        </label>
      </section>

      <section className="space-y-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Planning &amp; people</h3>
          <p className="mt-1 text-xs text-gray-500">Connect this task to delivery work and project members.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Departments
          </label>
          {departmentOptions.length ? (
            <div className="flex flex-wrap gap-2">
              {departmentOptions.map((department) => {
                const isSelected = (formData.labelIds || []).includes(department.id);
                return (
                  <label
                    key={department.id}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${isSelected ? "border-blue-300 bg-blue-50 text-blue-900" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelection("labelIds", department.id)}
                      className="sr-only"
                    />
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: department.color }} />
                    {department.name}
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-gray-500">Department tags will be available when configured for this project.</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sprint
            </label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
              value={formData.sprintId || ''}
              onChange={(e) =>
                setFormData({ ...formData, sprintId: e.target.value || null })
              }
            >
              <option value="">No sprint (backlog)</option>
              {sprintOptions.map((sprint) => (
                <option key={sprint.id} value={sprint.id}>
                  {sprint.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phase
            </label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
              value={formData.phaseId || ''}
              onChange={(e) =>
                setFormData({ ...formData, phaseId: e.target.value || null })
              }
            >
              <option value="">No phase</option>
              {phaseOptions.map((phase) => (
                <option key={phase.id} value={phase.id}>
                  {phase.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Task
          </label>
          <select
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
            value={formData.parentTaskId}
            onChange={(e) =>
              setFormData({ ...formData, parentTaskId: e.target.value })
            }
          >
            <option value="">None</option>
            {parentTaskOptions.map((taskItem) => (
              <option key={taskItem.id} value={taskItem.id}>
                {taskItem.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Assignee
          </label>
          <select
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white"
            value={formData.assigneeId}
            onChange={(e) =>
              setFormData({ ...formData, assigneeId: e.target.value })
            }
          >
            <option value="">Unassigned</option>
            {Object.entries(groupedUserOptions).map(([department, members]) => (
              <optgroup key={department} label={department}>
                {members.map((user) => (
                  <option key={user.id} value={user.id}>{user.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Owners
          </label>
          <div className="border border-gray-200 rounded-lg p-3 h-36 overflow-y-auto">
            {userOptions.length === 0 && (
              <p className="text-sm text-gray-500">
                No users available yet.
              </p>
            )}

            {Object.entries(groupedUserOptions).map(([department, members]) => (
              <div key={department}>
                <p className="mt-2 mb-1 text-xs font-semibold uppercase text-gray-500">{department}</p>
                {members.map((user) => (
                  <label key={user.id} className="flex items-center gap-2 text-sm py-1">
                    <input
                      type="checkbox"
                      checked={safeOwnerIds.includes(user.id)}
                      onChange={() => toggleSelection("ownerIds", user.id)}
                    />
                    {user.label}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Team Members
          </label>
          <div className="border border-gray-200 rounded-lg p-3 h-36 overflow-y-auto">
            {userOptions.length === 0 && (
              <p className="text-sm text-gray-500">
                No users available yet.
              </p>
            )}

            {Object.entries(groupedUserOptions).map(([department, members]) => (
              <div key={department}>
                <p className="mt-2 mb-1 text-xs font-semibold uppercase text-gray-500">{department}</p>
                {members.map((user) => (
                  <label key={user.id} className="flex items-center gap-2 text-sm py-1">
                    <input
                      type="checkbox"
                      checked={safeTeamIds.includes(user.id)}
                      onChange={() => toggleSelection("teamIds", user.id)}
                    />
                    {user.label}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>

      </section>

    </div>
  );
}