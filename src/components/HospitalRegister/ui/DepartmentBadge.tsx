import React from 'react';

interface DepartmentBadgeProps {
  label: string;
  icon?: string;
  isSelected?: boolean;
  onClick?: () => void;
}

export const DepartmentBadge: React.FC<DepartmentBadgeProps> = ({
  label,
  icon,
  isSelected,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-all active:scale-95 border ${
        isSelected
          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
      }`}
    >
      {icon && <span>{icon}</span>}
      <span>{label}</span>
    </button>
  );
};
