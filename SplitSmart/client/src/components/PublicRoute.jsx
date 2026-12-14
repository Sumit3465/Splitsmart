import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LoadingSpinner } from "./LoadingSpinner";

export const PublicRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <LoadingSpinner message="Loading SplitSmart..." />
    );
  }

  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
};
