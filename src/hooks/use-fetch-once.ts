import { useEffect, useRef } from "react";

export function useFetchOnce<T>(
  fetcher: () => Promise<T>,
  onSuccess: (data: T) => void,
  onError: (err: string) => void
) {
  const fetchedRef = useRef(false);
  const fetcherRef = useRef(fetcher);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  fetcherRef.current = fetcher;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    if (fetchedRef.current) {
      return;
    }
    fetchedRef.current = true;

    fetcherRef
      .current()
      .then((data) => onSuccessRef.current(data))
      .catch((err) => onErrorRef.current(String(err)));
  }, []);
}
