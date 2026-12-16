import React from "react";

export const LoadingSpinner = ({
  message = "Loading...",
}) => {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-4 py-12"
    >
      <div
        className="h-10 w-10 animate-spin rounded-full
        border-4 border-solid border-gray-700
        border-t-orange-500"
      />

      <p className="text-sm text-gray-400">
        {message}
      </p>
    </div>
  );
};