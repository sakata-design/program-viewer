export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

function generateOAuthState(redirectUri: string): string {
  const randomBytes = new Uint8Array(16);
  crypto.getRandomValues(randomBytes);
  const nonce = Array.from(randomBytes, b =>
    b.toString(16).padStart(2, "0")
  ).join("");
  const state = btoa(JSON.stringify({ redirectUri, nonce }));
  sessionStorage.setItem("oauth_state", state);
  return state;
}

// Generate login URL at runtime so redirect URI reflects the current origin.
export const getLoginUrl = () => {
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;
  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const state = generateOAuthState(redirectUri);

  const url = new URL(`${oauthPortalUrl}/app-auth`);
  url.searchParams.set("appId", appId);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  return url.toString();
};
