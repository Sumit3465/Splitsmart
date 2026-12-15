import React from "react";
import { Inbox } from "lucide-react";

export const EmptyState = ({
  title = "No data found",
  message = "There is nothing to display.",
  actionText,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center
      gap-4 rounded-2xl bg-slate-800/50 px-6 py-12
      text-center">

      <Inbox size={48} className="text-orange-400" />

      <h3 className="text-xl font-semibold text-white">
        {title}
      </h3>

      <p className="text-sm text-gray-400">
        {message}
      </p>

      {actionText && onAction && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={onAction}
        >
          {actionText}
        </button>
      )}
    </div>
  );
};