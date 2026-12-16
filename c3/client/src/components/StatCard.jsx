import React from "react";

export const StatCard = ({
  title,
  value,
  icon: Icon,
  description,
}) => {
  return (
    <div className="rounded-2xl bg-slate-800 p-6
      shadow-lg transition duration-300
      hover:-translate-y-1">

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-400">
          {title}
        </p>

        {Icon && (
          <div className="rounded-xl bg-orange-500/10 p-3">
            <Icon size={24} className="text-orange-400" />
          </div>
        )}
      </div>

      <h2 className="mt-4 text-3xl font-bold text-white">
        {value}
      </h2>

      {description && (
        <p className="mt-2 text-sm text-gray-400">
          {description}
        </p>
      )}
    </div>
  );
};
