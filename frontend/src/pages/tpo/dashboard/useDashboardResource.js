import { useCallback, useEffect, useRef, useState } from "react";

export default function useDashboardResource(load) {
  const revisionRef = useRef(0);
  const [state, setState] = useState({ data: null, loading: true, error: "", updatedAt: null });

  const refresh = useCallback(async () => {
    const current = ++revisionRef.current;
    setState(previous => ({ ...previous, loading: true, error: "" }));
    try {
      const data = await load();
      if (current === revisionRef.current) {
        setState({ data, loading: false, error: "", updatedAt: new Date() });
      }
    } catch (error) {
      if (current === revisionRef.current) {
        setState(previous => ({ ...previous, loading: false, error: error.message || "Unable to load this section." }));
      }
    }
  }, [load]);

  useEffect(() => {
    refresh();
    return () => { revisionRef.current += 1; };
  }, [refresh]);

  return { ...state, refresh };
}
