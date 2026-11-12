import { afterEach } from "vitest";

/** Unmounts anything a component test rendered, so one test cannot leave a
 *  dialog or a focused element behind for the next. Only applies when a DOM
 *  exists — node-environment tests skip it. */
afterEach(async () => {
  if (typeof document === "undefined") return;
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
