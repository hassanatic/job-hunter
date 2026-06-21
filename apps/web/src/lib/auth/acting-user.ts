import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { CurrentUser } from "./current-user";

/**
 * Lets server code run "as" a specific user without a cookie session — used by
 * the worker API routes (authenticated by a shared secret, not a browser
 * session). `getCurrentUser()` checks this context first.
 */
const als = new AsyncLocalStorage<CurrentUser>();

export function runAsUser<T>(user: CurrentUser, fn: () => Promise<T>): Promise<T> {
  return als.run(user, fn);
}

export function getActingUser(): CurrentUser | undefined {
  return als.getStore();
}
