import {InviteEntry} from "./components/Sharing";
import { Profile } from "./pages/Profile";
import { Analytics } from "./pages/Analytics";
import { ExpenseHistory } from "./pages/ExpenseHistory";
import { Landing } from "./pages/Landing";
import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";

import { AppLayout } from "./layouts/AppLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PublicRoute } from "./components/PublicRoute";

import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { Dashboard } from "./pages/Dashboard";
import { GroupDetails } from "./pages/GroupDetails";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/join" element={<InviteEntry />} />
          {/* Shared layout */}
          <Route element={<AppLayout />}>

            {/* Public routes */}
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            {/* Protected routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="expenses" element={<ExpenseHistory />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="profile" element={<Profile />} />

              <Route
                path="groups/:id"
                element={<GroupDetails />}
              />
            </Route>

            {/* Unknown routes */}
            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
