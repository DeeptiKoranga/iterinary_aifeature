import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { proxyDevServer } from "./proxy/devServer";

export default defineConfig(({ mode }) => {
  /** Loaded with an empty prefix so server-only keys are visible to the dev
   *  proxy. They are assigned to process.env, NOT to import.meta.env, so Vite
   *  never inlines them into the client bundle. */
  const env = loadEnv(mode, process.cwd(), "");
  for (const name of ["GEOAPIFY_KEY", "GEMINI_API_KEY", "MAKE_SHARED_SECRET", "MAKE_EXTRACT_WEBHOOK_URL", "MAKE_PERSONALIZE_WEBHOOK_URL"]) {
    const value = env[name];
    if (value) process.env[name] = value;
  }

  return { plugins: [react(), tailwindcss(), proxyDevServer()] };
});

