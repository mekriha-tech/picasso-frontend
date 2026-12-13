import path from "node:path";
import { transformWithOxc } from "vite";
import { defineConfig } from "vitest/config";

// The app's components are .js files that contain JSX (Next allows it); compile them as JSX.
const jsxInJs = {
  name: "jsx-in-js",
  enforce: "pre",
  async transform(code, id) {
    if (!/[\/]src[\/].*\.js$/.test(id)) return null;
    return transformWithOxc(code, id.replace(/\.js$/, ".jsx"), { jsx: { runtime: "automatic" } });
  },
};

export default defineConfig({
  plugins: [jsxInJs],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "jsdom",
    // The app guesses where a visitor is from the time zone: tests run as a visitor in India unless they say.
    env: { TZ: "Asia/Kolkata" },
    setupFiles: ["./vitest.setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
    restoreMocks: true,
  },
});
