import { create } from "zustand";
import { resourceAPI } from "../api/api";
import { useProjectStore, fetchAllProjectTasks } from "./projectStore"

export const useTaskStore = create((set, get) => ({
    tasks: [],
    currentTask: null,
    isLoading: false,
    error: null,
    lastFetched: 0,
    lastRateLimit: 0, 

   
    getTasks: async (filters = {}, retryCount = 0, forceRefresh = false) => {
    const now = Date.now();
    const state = get();

    // Respect the five-minute cache unless a forced refresh is requested.
    if (
        !forceRefresh &&
        state.tasks.length > 0 &&
        state.lastFetched &&
        now - state.lastFetched < 300000
    ) {
        return { tasks: state.tasks };
    }

    // Prevent unnecessary requests after rate limiting.
    if (
        !forceRefresh &&
        state.lastRateLimit &&
        now - state.lastRateLimit < 60000
    ) {
        const message = "Too many requests. Please try again later.";
        set({ error: message, isLoading: false });
        throw new Error(message);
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

        const fetchedTasks =
            response.data.tasks || response.data.data || [];

        set({
            tasks: fetchedTasks,
            isLoading: false,
            error: null,
            lastFetched: Date.now(),
            lastRateLimit: 0,
        });

        return response.data;

    } catch (error) {
        if (error.response?.status === 429) {
            set({ lastRateLimit: Date.now() });
        }

        const friendlyMsg =
            error.response?.data?.message ||
            (error.response?.status === 429
                ? "Too many requests. Please try again later."
                : "Error fetching tasks. Please try again.");

        console.error("getTasks failed:", error);

        set({
            error: friendlyMsg,
            isLoading: false,
        });

        // Propagate the error so calling components can handle it.
        throw error;
    }
},


    getTaskById: async (id) => {
        set({ isLoading: true, error: null });
        try {
            const response = await resourceAPI.get(`/tasks/${id}`);
            set({ currentTask: response.data?.data ?? response.data, isLoading: false });
            return response.data;
        } catch (error) {
            set({ error: error.response?.data?.message || "Error fetching task", isLoading: false });
            throw error;
        }
    },

 

    createTask: async (taskData) => {
        set({ isLoading: true, error: null });
        try {
            const response = await resourceAPI.post("/tasks", taskData);
            set((state) => ({
                tasks: [...state.tasks, response.data?.data ?? response.data],
                isLoading: false,
            }));
            return response.data;
        } catch (error) {
            set({ error: error.response?.data?.message || "Error creating task", isLoading: false });
            throw error;
        }
    },

    updateTask: async (id, taskData) => {
        set({ isLoading: true, error: null });
        try {
            const response = await resourceAPI.patch(`/tasks/${id}`, taskData);
            const updated = response.data?.data ?? response.data;
            set((state) => ({
                tasks: state.tasks.map((task) => (task.id === id ? updated : task)),
                currentTask: updated,
                isLoading: false,
            }));
            return response.data;
        } catch (error) {
            set({ error: error.response?.data?.message || "Error updating task", isLoading: false });
            throw error;
        }
    },

    deleteTask: async (id) => {
        set({ isLoading: true, error: null });
        try {
            const response = await resourceAPI.delete(`/tasks/${id}`);
            set((state) => ({
                tasks: state.tasks.filter((task) => task.id !== id),
                currentTask: null,
                isLoading: false,
            }));
            return response.data;
        } catch (error) {
            set({ error: error.response?.data?.message || "Error deleting task", isLoading: false });
            throw error;
        }
    },

    getTaskSummary: async (projectId) => {
        set({ isLoading: true, error: null });
        try {
            const response = await resourceAPI.get(`/tasks/projects/${projectId}/summary`);
            set({ isLoading: false });
            return response.data;
        } catch (error) {
            set({ error: error.response?.data?.message || "Error fetching task summary", isLoading: false });
            throw error;
        }
    },

    clearCurrentTask: () => set({ currentTask: null }),
    clearError: () => set({ error: null }),
}));