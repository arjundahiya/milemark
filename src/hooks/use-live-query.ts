"use client";

import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";

export interface LiveQueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | undefined;
}

export function useLiveQuery<T>(query: () => T | Promise<T>): LiveQueryState<T> {
  const [state, setState] = useState<LiveQueryState<T>>({
    data: undefined,
    loading: true,
    error: undefined,
  });
  const queryRef = useRef(query);

  useEffect(() => {
    queryRef.current = query;
  });

  useEffect(() => {
    const subscription = liveQuery(() => queryRef.current()).subscribe({
      next: (data) => setState({ data, loading: false, error: undefined }),
      error: (error: Error) =>
        setState({ data: undefined, loading: false, error }),
    });
    return () => subscription.unsubscribe();
  }, []);

  return state;
}