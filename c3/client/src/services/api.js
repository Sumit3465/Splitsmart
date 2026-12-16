import axios from "axios";

// Create reusable Axios instance
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 12000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT token
client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("splitsmart_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Handle API responses and errors
client.interceptors.response.use(
  (response) => response.data,

  (error) => {
    const status = error.response?.status;

    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "Request timed out. Please try again."
        : "Unable to connect to the server.");

    const apiError = new Error(message);
    apiError.status = status;
    apiError.data = error.response?.data;

    return Promise.reject(apiError);
  }
);

// API services
export const api = {
  // Authentication
  auth: {
    updateProfile: name => client.patch("/auth/me", {name}),
    changePassword: data => client.put("/auth/password", data),
    register: (userData) =>
      client.post("/auth/register", userData),

    login: (credentials) =>
      client.post("/auth/login", credentials),

    getMe: () =>
      client.get("/auth/me"),

    searchUsers: (query) =>
      client.get("/auth/search", {
        params: { query },
      }),
  },

  // Groups
  groups: {
    getAll: () =>
      client.get("/groups"),

    create: (groupData) =>
      client.post("/groups", groupData),

    getById: (id) =>
      client.get(`/groups/${id}`),

    update: (id, data) =>
      client.put(`/groups/${id}`, data),

    delete: (id) =>
      client.delete(`/groups/${id}`),

    getBalances: (id) =>
      client.get(`/groups/${id}/balances`),

    settle: (id, balances = null) =>
      client.post(
        `/groups/${id}/settle`,
        balances ? { balances } : {}
      ),

    getSettlements: (id) =>
      client.get(`/groups/${id}/settlements`),
  },

  // Expenses
  expenses: {
    getAll: (groupId = null, signal) =>
      client.get("/expenses", {
        params: groupId ? { groupId } : {},
        signal,
      }),

    create: (expenseData) =>
      client.post("/expenses", expenseData),

    getById: (id) =>
      client.get(`/expenses/${id}`),

    update: (id, data) =>
      client.put(`/expenses/${id}`, data),

    delete: (id) =>
      client.delete(`/expenses/${id}`),
  },
};

export const sharing = {
  profile: () => client.get('/groups/upi'),
  save: data => client.put('/groups/upi',data),
  invite: (id,method) => client.request({method,url:'/groups/'+id+'/invite'}),
  join: code => client.post('/groups/join',{code}),
  plan: id => client.get('/groups/'+id+'/payments'),
  report: (id,{from,to,amount,guest}) => client.post('/groups/'+id+'/payments',{from,to,amount,guest}),
  respond: (id,pid,state) => client.patch('/groups/'+id+'/payments/'+pid,{state})
};
