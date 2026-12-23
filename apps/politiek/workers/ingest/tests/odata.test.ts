import { describe, expect, it } from "vitest";
import { fetchRecentMotions, ODataFetchError } from "../src/odata.js";

function makeResponse(init: {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}): Response {
  return new Response(JSON.stringify(init.body ?? {}), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
  });
}

describe("fetchRecentMotions", () => {
  it("builds the right URL and returns the Motie list", async () => {
    let seenUrl = "";
    const fetchImpl = (async (input: RequestInfo | URL) => {
      seenUrl = String(input);
      return makeResponse({ body: { value: [{ Id: "x" }] } });
    }) as typeof fetch;

    const result = await fetchRecentMotions({ fetchImpl, sleep: async () => {} });
    expect(result).toEqual([{ Id: "x" }]);
    expect(seenUrl).toContain("/OData/v4/2.0/Zaak?");
    expect(seenUrl).toContain("%24filter=Soort+eq+%27Motie%27");
    expect(seenUrl).toContain("%24orderby=GewijzigdOp+desc");
    expect(seenUrl).toContain("%24top=250");
  });

  it("retries on 429 until success", async () => {
    let calls = 0;
    const slept: number[] = [];
    const fetchImpl = (async () => {
      calls += 1;
      if (calls === 1) return makeResponse({ status: 429, headers: { "Retry-After": "2" } });
      return makeResponse({ body: { value: [] } });
    }) as typeof fetch;

    const result = await fetchRecentMotions({
      fetchImpl,
      sleep: async (ms) => { slept.push(ms); },
      maxAttempts: 3,
    });
    expect(result).toEqual([]);
    expect(calls).toBe(2);
    expect(slept[0]).toBe(2000); // Respects Retry-After
  });

  it("gives up after maxAttempts on persistent 429", async () => {
    const fetchImpl = (async () => makeResponse({ status: 429 })) as typeof fetch;
    await expect(
      fetchRecentMotions({ fetchImpl, sleep: async () => {}, maxAttempts: 2 }),
    ).rejects.toMatchObject({ name: "ODataFetchError", status: 429, retryable: true });
  });

  it("does not retry on 4xx that is not 429", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return makeResponse({ status: 400 });
    }) as typeof fetch;
    await expect(
      fetchRecentMotions({ fetchImpl, sleep: async () => {}, maxAttempts: 3 }),
    ).rejects.toMatchObject({ name: "ODataFetchError", status: 400, retryable: false });
    expect(calls).toBe(1);
  });

  it("retries on 5xx and succeeds", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      if (calls < 3) return makeResponse({ status: 503 });
      return makeResponse({ body: { value: [{ Id: "y" }] } });
    }) as typeof fetch;

    const result = await fetchRecentMotions({
      fetchImpl,
      sleep: async () => {},
      maxAttempts: 3,
    });
    expect(result).toEqual([{ Id: "y" }]);
    expect(calls).toBe(3);
  });

  it("throws ODataFetchError on an AbortError (timeout)", async () => {
    const fetchImpl = (async () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    }) as typeof fetch;
    await expect(
      fetchRecentMotions({ fetchImpl, sleep: async () => {}, maxAttempts: 1 }),
    ).rejects.toBeInstanceOf(ODataFetchError);
  });
});
