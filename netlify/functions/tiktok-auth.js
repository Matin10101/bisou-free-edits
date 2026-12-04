import { makeState } from "../lib/oauth-state.js";

export default async (request) => {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });

  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const redirectUri = process.env.TIKTOK_REDIRECT_URI;
  const scopes = process.env.TIKTOK_SCOPES;
  if (!clientKey || !redirectUri || !scopes || !process.env.TIKTOK_OAUTH_STATE_SECRET) {
    return new Response("TikTok connection is not configured yet.", { status: 503 });
  }

  let signedState;
  try { signedState = makeState(); }
  catch { return new Response("TikTok connection is not configured yet.", { status: 503 }); }

  const state = signedState.split(".")[0];
  const authorize = new URL("https://www.tiktok.com/v2/auth/authorize/");
  authorize.searchParams.set("client_key", clientKey);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", scopes);
  authorize.searchParams.set("redirect_uri", redirectUri);
  authorize.searchParams.set("state", state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorize.toString(),
      "Set-Cookie": `tiktok_oauth_state=${encodeURIComponent(signedState)}; HttpOnly; Secure; SameSite=Lax; Path=/.netlify/functions; Max-Age=600`
    }
  });
};
