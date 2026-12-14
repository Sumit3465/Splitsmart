import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export const ErrorState = ({ message, onRetry }) => {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center
      gap-4 rounded-xl bg-red-500/10 p-6 text-center"
    >
      <AlertCircle size={42} className="text-red-400" />

      <h3 className="text-lg font-semibold text-red-400">
        Something went wrong
      </h3>

      <p className="text-sm text-gray-300">
        {message || "Unable to load data."}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-primary"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      )}
    </div>
  );
};
