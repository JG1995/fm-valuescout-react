import { recomputeDerived } from "@/lib/tauri";

interface MutateAndRecomputeOptions<TDomain> {
  mutate: () => Promise<unknown>;
  onDomainData: (data: TDomain) => void;
  onError: (err: string) => void;
  onMetrics?: (metrics: string[]) => void;
  refetchDomain: () => Promise<TDomain>;
  refetchMetrics?: () => Promise<string[]>;
}

export async function mutateAndRecompute<TDomain>({
  mutate,
  refetchDomain,
  refetchMetrics,
  onDomainData,
  onMetrics,
  onError,
}: MutateAndRecomputeOptions<TDomain>) {
  try {
    await mutate();
    await recomputeDerived();
    const domainData = await refetchDomain();
    onDomainData(domainData);
    if (refetchMetrics && onMetrics) {
      const metrics = await refetchMetrics();
      onMetrics(metrics);
    }
  } catch (err) {
    onError(String(err));
    throw err;
  }
}
