# TikTok OAuth setup

This branch adds a Netlify Functions OAuth start endpoint and callback for Bisoù Free Edits.

## Endpoints

- Start TikTok authorisation: `/.netlify/functions/tiktok-auth`
- OAuth callback: `/.netlify/functions/tiktok-callback`

Register this exact redirect URI in the TikTok Developer portal for the deployed site:

`https://bisou-free-edits.netlify.app/.netlify/functions/tiktok-callback`

## Netlify environment variables

Set these in Netlify site environment variables, scoped to Functions/runtime (or all contexts):

- `TIKTOK_CLIENT_KEY` — TikTok app client key.
- `TIKTOK_CLIENT_SECRET` — TikTok app client secret. Mark as secret.
- `TIKTOK_REDIRECT_URI` — exact callback URI above.
- `TIKTOK_SCOPES` — comma-separated list of the exact scopes approved/configured for this app.
- `TIKTOK_OAUTH_STATE_SECRET` — a long random secret used to sign the OAuth state cookie. Keep private.
- `TIKTOK_TOKEN_ENCRYPTION_KEY` — base64-encoded 32-byte random key used for AES-256-GCM encryption of tokens before database storage. Keep private and back it up securely; losing it makes stored tokens unreadable.

Never put any of these values in GitHub or frontend JavaScript. Do not send secrets in chat.

## Database and deployment

The `@netlify/database` dependency triggers Netlify Database provisioning when this branch is deployed on an eligible credit-based plan. The migration creates the `tiktok_tokens` table. Database compute and bandwidth consume Netlify credits.

This branch has not been deployed. Before deploying, add the environment variables and confirm the account's available credits. After deployment, test the OAuth flow with a TikTok developer test account and confirm token storage without logging or exposing token values.

The current callback stores encrypted tokens by TikTok `open_id`. A full user-account/session system and token refresh workflow are separate follow-up work. Direct posting is not implemented by this callback and requires the relevant TikTok permissions and approval.
