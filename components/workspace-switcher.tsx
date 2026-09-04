'use client';

import { useState } from 'react';

type Ws = { id: string; name: string };

export default function WorkspaceSwitcher({
  workspaces,
  activeId,
  canAdd,
}: {
  workspaces: Ws[];
  activeId: string | null;
  canAdd: boolean;
}) {
  const [open, setOpen] = useState(false);
  const active = workspaces.find((w) => w.id === activeId) ?? workspaces[0];
  if (!active) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-sm text-gray-700 hover:text-gray-900 transition"
      >
        <span className="font-medium max-w-[140px] truncate">{active.name}</span>
        <span className="text-gray-400 text-xs">▾</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 mt-2 w-56 bg-white rounded-xl border border-gray-100 shadow-lg py-1 z-20">
            <p className="px-3 py-1.5 text-xs font-medium text-gray-400 uppercase tracking-wide">
              Workspaces
            </p>
            {workspaces.map((w) => (
              <a
                key={w.id}
                href={`/api/workspaces/select?id=${w.id}`}
                className={`flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50 ${
                  w.id === active.id ? 'text-gray-900 font-medium' : 'text-gray-600'
                }`}
              >
                <span className="truncate">{w.name}</span>
                {w.id === active.id && <span className="text-green-500 text-xs">✓</span>}
              </a>
            ))}
            <div className="border-t border-gray-100 mt-1 pt-1">
              {canAdd ? (
                <a href="/onboarding" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                  + Add workspace
                </a>
              ) : (
                <a href="/billing" className="block px-3 py-2 text-sm text-gray-500 hover:bg-gray-50">
                  Upgrade to add more →
                </a>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
