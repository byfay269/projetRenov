import React from "react";

export const Dialog = ({ open, onOpenChange, children }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md max-w-md w-full">
        {children}
        <button
          onClick={() => onOpenChange(false)}
          className="mt-4 px-4 py-2 bg-gray-800 text-white rounded"
        >
          Fermer
        </button>
      </div>
    </div>
  );
};
