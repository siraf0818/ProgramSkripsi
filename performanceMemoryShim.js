/**
 * Debug-only compatibility shim for tooling that assumes Chromium's
 * non-standard `performance.memory` API exists.
 */
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  try {
    const root =
      typeof global !== 'undefined'
        ? global
        : typeof window !== 'undefined'
          ? window
          : undefined;

    const fallbackMemory = {
      usedJSHeapSize: 0,
      totalJSHeapSize: 0,
      jsHeapSizeLimit: 0,
    };

    const install = target => {
      if (!target) {
        return;
      }

      if (!target.performance) {
        target.performance = {};
      }

      if (target.performance.memory == null) {
        Object.defineProperty(target.performance, 'memory', {
          configurable: true,
          enumerable: false,
          get() {
            return fallbackMemory;
          },
        });
      }
    };

    install(root);
    install(root && root.window);
  } catch {
    // Best-effort debug shim only.
  }
}
