import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { isViewOnlyAdmin, VIEW_ONLY_REFUSED_EVENT, watchRefusedChanges } from '../auth/viewOnlyAdmin';

// Form submit buttons, and buttons whose icon is a bin, pen or save disk. Anything
// else that tries to change data is refused by the server and explained by the badge.
const HIDE_EDIT_BUTTONS = `
  button[type="submit"],
  button:has(svg[class*="lucide-trash"]),
  button:has(svg[class*="lucide-pen"]),
  button:has(svg[class*="lucide-square-pen"]),
  button:has(svg[class*="lucide-save"]) { display: none !important; }
`;

/** Shown in every admin panel while signed in with a view-only login. */
const ViewOnlyAdminBadge = () => {
  const { pathname } = useLocation();
  const [refused, setRefused] = useState(false);
  const viewOnly = isViewOnlyAdmin(pathname);

  useEffect(() => {
    if (!viewOnly) return undefined;
    watchRefusedChanges();
    let timer;
    const onRefused = () => {
      setRefused(true);
      clearTimeout(timer);
      timer = setTimeout(() => setRefused(false), 5000);
    };
    window.addEventListener(VIEW_ONLY_REFUSED_EVENT, onRefused);
    return () => {
      window.removeEventListener(VIEW_ONLY_REFUSED_EVENT, onRefused);
      clearTimeout(timer);
    };
  }, [viewOnly]);

  if (!viewOnly) return null;
  return (
    <>
      <style>{HIDE_EDIT_BUTTONS}</style>
      <div
        role="status"
        className={`pointer-events-none fixed bottom-4 left-1/2 z-[99999] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg ${
          refused ? 'bg-red-600' : 'bg-slate-800'
        }`}
      >
        <Eye size={14} aria-hidden />
        {refused ? 'Not saved: this login can only view' : 'View only'}
      </div>
    </>
  );
};

export default ViewOnlyAdminBadge;
