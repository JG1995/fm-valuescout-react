import { beforeEach, describe, expect, it, vi } from "vitest";
import { mutateAndRecompute } from "./mutate-and-recompute";

// Mock the tauri module
vi.mock("@/lib/tauri", () => ({
  recomputeDerived: vi.fn().mockResolvedValue({ player_count: 10 }),
}));

/** No-op async function for mock callbacks that need to return a promise. */
const noopAsync = () => Promise.resolve();

describe("mutateAndRecompute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls mutate, recompute, and refetchDomain in order", async () => {
    const callOrder: string[] = [];
    const mutate = vi.fn(() => {
      callOrder.push("mutate");
      return Promise.resolve();
    });
    const refetchDomain = vi.fn(() => {
      callOrder.push("refetchDomain");
      return Promise.resolve({ data: "domain" });
    });
    const onDomainData = vi.fn();
    const onError = vi.fn();

    await mutateAndRecompute({
      mutate,
      refetchDomain,
      onDomainData,
      onError,
    });

    expect(callOrder).toEqual(["mutate", "refetchDomain"]);
    expect(onDomainData).toHaveBeenCalledWith({ data: "domain" });
    expect(onError).not.toHaveBeenCalled();
  });

  it("calls refetchMetrics and onMetrics when provided", async () => {
    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const refetchMetrics = vi.fn(() => Promise.resolve(["metric1", "metric2"]));
    const onDomainData = vi.fn();
    const onMetrics = vi.fn();
    const onError = vi.fn();

    await mutateAndRecompute({
      mutate,
      refetchDomain,
      refetchMetrics,
      onDomainData,
      onMetrics,
      onError,
    });

    expect(refetchMetrics).toHaveBeenCalled();
    expect(onMetrics).toHaveBeenCalledWith(["metric1", "metric2"]);
  });

  it("does not call refetchMetrics when onMetrics is not provided", async () => {
    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const refetchMetrics = vi.fn(() => Promise.resolve(["metric1"]));
    const onDomainData = vi.fn();
    const onError = vi.fn();

    await mutateAndRecompute({
      mutate,
      refetchDomain,
      refetchMetrics,
      onDomainData,
      onError,
    });

    expect(refetchMetrics).not.toHaveBeenCalled();
  });

  it("does not call refetchMetrics when refetchMetrics is not provided", async () => {
    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const onDomainData = vi.fn();
    const onMetrics = vi.fn();
    const onError = vi.fn();

    await mutateAndRecompute({
      mutate,
      refetchDomain,
      onDomainData,
      onMetrics,
      onError,
    });

    expect(onMetrics).not.toHaveBeenCalled();
  });

  it("calls onError and re-throws when mutate fails", async () => {
    const mutate = vi.fn(() => Promise.reject(new Error("mutate failed")));
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const onDomainData = vi.fn();
    const onError = vi.fn();

    await expect(
      mutateAndRecompute({ mutate, refetchDomain, onDomainData, onError })
    ).rejects.toThrow("mutate failed");

    expect(onError).toHaveBeenCalledWith("Error: mutate failed");
    expect(onDomainData).not.toHaveBeenCalled();
  });

  it("calls onError and re-throws when recomputeDerived fails", async () => {
    const { recomputeDerived } = await import("@/lib/tauri");
    vi.mocked(recomputeDerived).mockRejectedValueOnce(
      new Error("recompute failed")
    );

    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const onDomainData = vi.fn();
    const onError = vi.fn();

    await expect(
      mutateAndRecompute({ mutate, refetchDomain, onDomainData, onError })
    ).rejects.toThrow("recompute failed");

    expect(onError).toHaveBeenCalledWith("Error: recompute failed");
    expect(onDomainData).not.toHaveBeenCalled();
  });

  it("calls onError and re-throws when refetchDomain fails", async () => {
    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() =>
      Promise.reject(new Error("refetch failed"))
    );
    const onDomainData = vi.fn();
    const onError = vi.fn();

    await expect(
      mutateAndRecompute({ mutate, refetchDomain, onDomainData, onError })
    ).rejects.toThrow("refetch failed");

    expect(onError).toHaveBeenCalledWith("Error: refetch failed");
    expect(onDomainData).not.toHaveBeenCalled();
  });

  it("calls onError and re-throws when refetchMetrics fails", async () => {
    const mutate = vi.fn(noopAsync);
    const refetchDomain = vi.fn(() => Promise.resolve("domain-data"));
    const refetchMetrics = vi.fn(() =>
      Promise.reject(new Error("metrics failed"))
    );
    const onDomainData = vi.fn();
    const onMetrics = vi.fn();
    const onError = vi.fn();

    await expect(
      mutateAndRecompute({
        mutate,
        refetchDomain,
        refetchMetrics,
        onDomainData,
        onMetrics,
        onError,
      })
    ).rejects.toThrow("metrics failed");

    expect(onError).toHaveBeenCalledWith("Error: metrics failed");
    // onDomainData should have been called before the metrics error
    expect(onDomainData).toHaveBeenCalledWith("domain-data");
    expect(onMetrics).not.toHaveBeenCalled();
  });
});
