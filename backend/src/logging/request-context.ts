import { AsyncLocalStorage } from 'node:async_hooks';

interface RequestContext {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestId<T>(requestId: string, fn: () => T): T {
  return storage.run({ requestId }, fn);
}

/** The id of the request being handled, from anywhere in the call chain (no parameter threading). */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
