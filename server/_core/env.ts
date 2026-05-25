export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  groqApiKey: process.env.GROQ_API_KEY ?? "",
};

// Validate required environment variables at startup
const REQUIRED_VARS: { key: keyof typeof ENV; envName: string }[] = [
  { key: "appId", envName: "VITE_APP_ID" },
  { key: "cookieSecret", envName: "JWT_SECRET" },
  { key: "oAuthServerUrl", envName: "OAUTH_SERVER_URL" },
];

const missingVars = REQUIRED_VARS.filter(v => !ENV[v.key]);
if (missingVars.length > 0) {
  console.warn(
    `[ENV] Missing required environment variables: ${missingVars.map(v => v.envName).join(", ")}. Some features will not work.`
  );
}
