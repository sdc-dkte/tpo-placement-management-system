import { useRef, useCallback } from "react";

export function useUnsavedClose(onClose, busyRef) {
  const dirtyRef = useRef(false);
  const markDirty = () => { dirtyRef.current = true; };
  const resetDirty = useCallback(() => { dirtyRef.current = false; }, []);
  const confirmLeave = () => !busyRef.current && (!dirtyRef.current || window.confirm("Discard unsaved changes?"));
  const requestClose = () => { if (confirmLeave()) onClose(); };
  return { markDirty, resetDirty, requestClose, confirmLeave };
}
