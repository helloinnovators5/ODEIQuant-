import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import { resolveDeploymentEnvironment } from "./src/lib/deploymentEnvironment";

const DEFAULT_API_PROXY_TARGET = "http://127.0.0.1:8080";

/**
 * The proxy target is a server-side hop, so it is validated as a plain origin: a path,
 * query, fragment or embedded credentials would silently reinterpret it, and a non-HTTP
 * scheme is not something the proxy can forward to.
 */
function resolveApiProxyTarget(configured: string | undefined): string {
  const value = configured?.trim() || DEFAULT_API_PROXY_TARGET;
  if (!/^https?:\/\/[^\s/?#@\\]+$/i.test(value)) {
    throw new Error(
      "VITE_API_PROXY_TARGET must be an http(s) origin such as http://127.0.0.1:8080, without credentials, path, query or fragment.",
    );
  }
  return value;
}

/**
 * `/v1` is forwarded to the loopback administrative API so the SPA can run in
 * `VITE_API_BASE_URL=same-origin` mode. The browser then only ever talks to the origin it
 * loaded from, which is what lets a phone on the LAN load the app over plain HTTP without a
 * tunnel, a second insecure origin or a CORS exception. Reads work this way; mutations and
 * OIDC still need an HTTPS origin on the API's `ADMIN_ALLOWED_ORIGINS` allowlist.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const deploymentEnvironment = resolveDeploymentEnvironment(env.VERCEL_ENV, env.VITE_APP_ENV, mode);
  return {
    define: {
      "import.meta.env.VITE_APP_ENV": JSON.stringify(deploymentEnvironment),
    },
    plugins: [nitro(), react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/v1": { target: resolveApiProxyTarget(env.VITE_API_PROXY_TARGET), changeOrigin: false },
      },
    },
    preview: { port: 4173, strictPort: true },
  };
});
