import { create } from "zustand";
import { resourceAPI } from "../api/api";
import { useProjectStore, fetchAllProjectTasks } from "./projectStore";

export const useTaskStore = create((set, get) => ({
  tasks: [],
  currentTask: null,
  isLoading: false,
  error: null,
  lastFetched: 0,
  lastRateLimit: 0,
  tasks: [],
  currentTask: null,
  isLoading: false,
  error: null,
  lastFetched: 0,
  lastRateLimit: 0,

  getTasks: async (filters = {}, retryCount = 0) => {
    const now = Date.now();
    const state = get();

    if (state.lastRateLimit && now - state.lastRateLimit < 60000) {
      console.warn("Skipping getTasks due to recent rate limit");
      set({
        error: "Too many requests. Please try again later.",
        isLoading: false
      });
      return { tasks: [] };
    }

    if (
      state.tasks &&
      state.tasks.length > 0 &&
      state.lastFetched &&
      now - state.lastFetched < 300000
    ) {
      return { tasks: state.tasks };
    }
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (filters.projectId) params.append("projectId", filters.projectId);
      if (filters.sprintId) params.append("sprintId", filters.sprintId);
      if (filters.status) params.append("status", filters.status);
      if (filters.overdue) params.append("overdue", filters.overdue);
      const response = await resourceAPI.get(
        `/tasks${params.toString() ? `?${params.toString()}` : ""}`
      );
      const now2 = Date.now();
      set({
        tasks: response.data.tasks || response.data.data || [],
        isLoading: false,
        lastFetched: now2
      });
      return response.data;
    } catch (error) {
      if (error.response && error.response.status === 429) {
        set({ lastRateLimit: now });
      }

      const friendlyMsg =
        error.response && error.response.status === 429
          ? "Too many requests. Please try again later."
          : error.response?.data?.message || "Error fetching tasks";
      console.error("getTasks failed:", error);
      set({ error: friendlyMsg, isLoading: false });
      return { tasks: [] };
    }
  },

  getTaskById: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const response = await resourceAPI.get(`/tasks/${id}`);
      set({
        currentTask: response.data?.data ?? response.data,
        isLoading: false
      });
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.message || "Error fetching task",
        isLoading: false
      });
      throw error;
    }
  },

  createTask: async (taskData) => {
    set({ isLoading: true, error: null });
    try {
      const response = await resourceAPI.post("/tasks", taskData);
      set((state) => ({
        tasks: [...state.tasks, response.data?.data ?? response.data],
        isLoading: false
      }));
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.message || "Error creating task",
        isLoading: false
      });
      throw error;
    }
  },

  updateTask: async (id, taskData) => {
    set({ isLoading: true, error: null });

    try {
      const response = await resourceAPI.patch(`/tasks/${id}`, taskData);
      const updated = response.data?.data ?? response.data;

      const statusToUI = {
        TODO: "todo",
        IN_PROGRESS: "inProgress",
        REVIEW: "review",
        DONE: "done",
        BLOCKED: "blocked",
        CANCELLED: "cancelled"
      };

      const rawStatus = updated.status;
      const uiStatus =
        statusToUI[String(rawStatus || "").toUpperCase()] || rawStatus;

      // Update the task store
      set((state) => ({
        tasks: state.tasks.map((task) =>
          String(task.id) === String(id) ? { ...task, ...updated } : task
        ),
        currentTask: updated,
        isLoading: false,
        lastFetched: 0
      }));

      // Update the project store used by Kanban
      useProjectStore.setState((state) => ({
        projectTasks: state.projectTasks.map((task) =>
          String(task.id) === String(id) ? { ...task, ...updated } : task
        ),

        activeSprint: state.activeSprint
          ? {
              ...state.activeSprint,
              tasks: state.activeSprint.tasks.map((task) =>
                String(task.id) === String(id)
                  ? {
                      ...task,
                      ...updated,
                      status: uiStatus,
                      rawStatus: rawStatus ?? task.rawStatus,
                      version: updated.version ?? task.version
                    }
                  : task
              )
            }
          : state.activeSprint
      }));

      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.message || "Error updating task",
        isLoading: false
      });

      throw error;
    }
  },

  deleteTask: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const response = await resourceAPI.delete(`/tasks/${id}`);
      set((state) => ({
        tasks: state.tasks.filter((task) => String(task.id) !== String(id)),
        currentTask: null,
        isLoading: false
      }));
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.message || "Error deleting task",
        isLoading: false
      });
      throw error;
    }
  },

  getTaskSummary: async (projectId) => {
    set({ isLoading: true, error: null });
    try {
      const response = await resourceAPI.get(
        `/tasks/projects/${projectId}/summary`
      );
      set({ isLoading: false });
      return response.data;
    } catch (error) {
      set({
        error: error.response?.data?.message || "Error fetching task summary",
        isLoading: false
      });
      throw error;
    }
  },

  clearCurrentTask: () => set({ currentTask: null }),
  clearError: () => set({ error: null })
}));
