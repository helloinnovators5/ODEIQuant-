#!/usr/bin/env node
/**
 * Preflight for the public OIDC SPA settings that enable administrator sign-in.
 *
 * Every `VITE_*` value is inlined into the browser bundle at build time. An unregistered
 * redirect URI, a redirect on the wrong origin or a control character in the client ID is
 * therefore discovered only after a real operator has already been redirected to the
 * provider — or, worse, after a deploy. This script replays the *same* validation the SPA
 * runs (`inspectIdentityConfiguration` in src/lib/identity.ts) against the values Vite will
 * actually inline, so the failure happens here instead.
 *
 * It deliberately imports the production module through Vite rather than re-implementing
 * the rules: a second copy of these rules would drift from the browser behaviour it claims
 * to check.
 *
 * Usage:
 *   node scripts/check-oidc-config.mjs                     # production mode
 *   node scripts/check-oidc-config.mjs --mode development  # local dev server values
 *
 * Exit codes: 0 usable configuration, 1 missing or invalid configuration, 2 usage error.
 */
import { createServer, loadEnv } from "vite";

const EXIT_OK = 0;
const EXIT_INVALID = 1;
const EXIT_USAGE = 2;

const USAGE = `Usage: node scripts/check-oidc-config.mjs [--mode <mode>]

  --mode <mode>   Vite mode whose .env files are loaded (default: production).
                  Use "development" to check the values behind \`npm run dev\`.
  -h, --help      Show this message.

Checks the public OIDC SPA settings that administrator sign-in depends on. Values are read
with the same precedence Vite uses: .env, .env.local, .env.<mode>, .env.<mode>.local and
the process environment.`;

function write(stream, text) {
  stream.write(text.endsWith("\n") ? text : `${text}\n`);
}

function parseArguments(argv) {
  let mode = "production";
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "-h" || argument === "--help") return { help: true, mode };
    if (argument === "--mode") {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("-")) throw new Error("--mode requires a value.");
      mode = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  return { help: false, mode };
}

/** The settings are inlined into the client bundle, so printing them leaks nothing new. */
function truncated(value) {
  if (!value) return "(unset)";
  return value.length > 96 ? `${value.slice(0, 93)}...` : value;
}

function describe(env, settingKeys) {
  const width = Math.max(...settingKeys.map((key) => key.length));
  return settingKeys.map((key) => `  ${key.padEnd(width)}  ${truncated(env[key]?.trim())}`).join("\n");
}

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    write(process.stderr, `${error.message}\n\n${USAGE}`);
    return EXIT_USAGE;
  }
  if (options.help) {
    write(process.stdout, USAGE);
    return EXIT_OK;
  }

  const env = loadEnv(options.mode, process.cwd(), "VITE_");

  // The SPA resolves this itself from window.location.origin. A build-time script has no
  // window, so the configured redirect URI supplies the origin and the check still catches
  // a sign-in/sign-out redirect pair that straddles two origins.
  let applicationOrigin = "https://spa.invalid";
  const configuredRedirect = env.VITE_OIDC_REDIRECT_URI?.trim() ?? "";
  if (configuredRedirect) {
    try {
      applicationOrigin = new URL(configuredRedirect).origin;
    } catch {
      // Leave the placeholder origin: the inspector rejects the malformed URL itself.
    }
  }

  const server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
  });

  let exitCode = EXIT_INVALID;
  try {
    const identity = await server.ssrLoadModule("/src/lib/identity.ts");
    const { REQUIRED_IDENTITY_SETTINGS, inspectIdentityConfiguration } = identity;
    const settingKeys = [...REQUIRED_IDENTITY_SETTINGS, "VITE_OIDC_ACR_VALUES", "VITE_OIDC_RESOURCE"];
    const inspection = inspectIdentityConfiguration(env, applicationOrigin);

    write(process.stdout, "ODEI Quant administrative SPA - OIDC preflight");
    write(process.stdout, `  vite mode         ${options.mode}`);
    write(
      process.stdout,
      `  read from         .env, .env.local, .env.${options.mode}, .env.${options.mode}.local, process env`,
    );
    write(process.stdout, "");
    write(process.stdout, describe(env, settingKeys));
    write(process.stdout, "");

    if (inspection.error) {
      write(process.stderr, `FAIL  ${inspection.error}`);
      if (inspection.missing.length > 0) {
        write(process.stderr, "");
        write(process.stderr, "Set these in .env.local (or the deployment environment):");
        for (const key of inspection.missing)
          write(process.stderr, `  ${key}=<value from the identity provider>`);
        write(process.stderr, "");
        write(
          process.stderr,
          "docs/operations/OIDC_ADMIN_SIGNIN_SETUP.md lists the provider registration steps.",
        );
      }
      return EXIT_INVALID;
    }

    if (!inspection.configuration) {
      write(
        process.stderr,
        "FAIL  No public OIDC settings are present, so administrator sign-in stays disabled.",
      );
      write(process.stderr, "");
      write(process.stderr, "Set these in .env.local (or the deployment environment):");
      for (const key of REQUIRED_IDENTITY_SETTINGS) {
        write(process.stderr, `  ${key}=<value from the identity provider>`);
      }
      write(process.stderr, "");
      write(
        process.stderr,
        "docs/operations/OIDC_ADMIN_SIGNIN_SETUP.md lists the provider registration steps.",
      );
      return EXIT_INVALID;
    }

    const configuration = inspection.configuration;
    write(process.stdout, "PASS  The public OIDC SPA settings are complete and internally consistent.");
    write(process.stdout, "");
    write(process.stdout, "Register these exact values with the identity provider:");
    write(process.stdout, `  sign-in redirect    ${configuration.redirectUri}`);
    write(process.stdout, `  sign-out redirect   ${configuration.postLogoutRedirectUri}`);
    write(process.stdout, `  application origin  ${applicationOrigin}`);
    write(process.stdout, "  client type         public SPA, Authorization Code + PKCE, no client secret");
    write(process.stdout, "  scopes              openid profile email");
    write(
      process.stdout,
      `  requested audience  ${configuration.resource ?? "(not requested; the API still enforces OIDC_AUDIENCE)"}`,
    );
    write(process.stdout, "");
    write(process.stdout, "The API server must agree with these values:");
    write(process.stdout, `  OIDC_ISSUER       ${configuration.authority}`);
    write(
      process.stdout,
      `  OIDC_AUDIENCE     ${configuration.resource ?? "<the access-token audience the API expects>"}`,
    );
    write(process.stdout, "  OIDC_JWKS_URL     <the provider's JWKS endpoint for that issuer>");
    if (configuration.acrValues) {
      write(process.stdout, `  OIDC_REQUIRED_ACR ${configuration.acrValues}   (or OIDC_REQUIRED_AMR)`);
    } else {
      write(
        process.stdout,
        "  OIDC_REQUIRED_ACR <unset here>: if the server enforces MFA assurance, set VITE_OIDC_ACR_VALUES to the same value.",
      );
    }
    write(process.stdout, "");
    write(
      process.stdout,
      "VITE_ values are inlined at build time: rebuild and redeploy the SPA after changing them.",
    );
    exitCode = EXIT_OK;
  } finally {
    await server.close();
  }
  return exitCode;
}

process.exit(await main());
