import { useCallback, useEffect, useRef, useState } from "react";

export default function useDashboardResource(load) {
  const requests = useRef({ revision: 0 }).current;
  const [state, setState] = useState({ data: null, loading: true, error: "", updatedAt: null });

  const refresh = useCallback(async () => {
    const current = ++requests.revision;
    setState(previous => ({ ...previous, loading: true, error: "" }));
    try {
      const data = await load();
      if (current === requests.revision) {
        setState({ data, loading: false, error: "", updatedAt: new Date() });
      }
    } catch (error) {
      if (current === requests.revision) {
        setState(previous => ({ ...previous, loading: false, error: error.message || "Unable to load this section." }));
      }
    }
  }, [load, requests]);

  useEffect(() => {
    refresh();
    return () => { requests.revision++; };
  }, [refresh, requests]);

  return { ...state, refresh };
}
