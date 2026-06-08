// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

/**
 * Safely read a nested value from an object by path, returning `fallback`
 * when any segment along the path is missing. Replaces lodash `get`.
 *
 * The path is either an array of keys (`['a', 'b']`) or a dot-separated
 * string (`'a.b'`). A string path is split on `.` so dynamic keys such as
 * PrimeVue locale lookups (`'aria.trueLabel'`) keep working.
 */
export function getPath<T = unknown>(
  source: unknown,
  path: ReadonlyArray<string> | string,
  fallback?: T,
): T {
  const segments = Array.isArray(path) ? path : String(path).split('.');
  let current: unknown = source;

  for (const segment of segments) {
    // Block prototype-chain keys so a crafted path cannot walk up the chain.
    if (current == null || segment === '__proto__') {
      return fallback as T;
    }
    current = (current as Record<string, unknown>)[segment];
  }

  return (current === undefined ? fallback : current) as T;
}
