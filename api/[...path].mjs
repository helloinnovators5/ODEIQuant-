import { createServerRuntime } from "../server/runtime.mjs";
import { createVercelApiHandler } from "../server/vercel-api-handler.mjs";

// Keep the runtime and PostgreSQL pool warm across invocations in the same
// serverless instance. Production readiness remains fail-closed until the
// approved OIDC/KMS/secret-provider composition is supplied server-side.
const runtime = createServerRuntime();
const handler = createVercelApiHandler(runtime);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
