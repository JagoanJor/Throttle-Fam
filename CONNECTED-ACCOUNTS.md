# Connect accounts before deployment

Run `npm start` or `node start` and open [Connected Accounts](http://127.0.0.1:3080/admin/accounts). Use the login printed in the terminal. Open this link on the same computer and in the same browser that will approve access. On mobile-sized screens the sidebar is inside **Dealer menu**.

## 1. Give Meta an HTTPS callback

Choose one of the two options below. The app serves the dashboard on port **3080** and accepts sign-in returns separately on **3081**. Only the second port is used for HTTPS callbacks.

### Option A · Use ngrok

1. [Set up ngrok for Windows](https://dashboard.ngrok.com/get-started/setup/windows) and authenticate it using your own account.
2. Keep the app running. Open a second PowerShell window and run the command below.

   ```powershell
   ngrok http 3081 --inspect=false
   ```

3. Copy the HTTPS forwarding address only. In **Connected Accounts → Local connection setup**, paste it into **HTTPS address** and click **Save address**. Do not include a path. Never point the tunnel at port 3080 or 27861.
4. The callback URL on each provider card should now use that address. Open a copied callback URL without parameters to check connectivity. Expect a short message confirming the listener is ready. The tunnel root intentionally returns 404.
5. Keep the tunnel running through authorization. The tunnel provider handles the redirect, including the short-lived authorization code. Stop it after connecting if you wish. If the address changes, update the saved address and the permitted URLs at Meta before reconnecting.

### Option B · Use private HTTPS on this PC

This option avoids a third-party tunnel. Use a trusted local hostname and certificate. Choose this route only if you have permission to configure the computer.

1. For example, map `throttlefam.test` to `127.0.0.1` in the Windows hosts file at `C:\Windows\System32\drivers\etc\hosts`. Add one line containing `127.0.0.1 throttlefam.test`. Editing this file usually needs administrator rights.
2. Use a trusted development certificate for that hostname. If using [mkcert](https://github.com/FiloSottile/mkcert), read its installation instructions first. Installing its local CA changes local trust settings. Protect its private key. Create the following files in your existing local shop folder.

   ```powershell
   Set-Location "$env:USERPROFILE\.throttle-fam-local"
   mkcert -cert-file callback-cert.pem -key-file callback-key.pem throttlefam.test
   ```

3. Restart the app from your project folder. Save `https://throttlefam.test:3081` as the HTTPS address. Verify the exact callback in the browser. Resolve certificate warnings before proceeding. If the provider rejects that name, use an accepted domain you control or option A. To return to option A, move both certificate files out of the local shop folder while the app is stopped and restart.

## 2. Configure one platform at a time

Create or select your app at [Meta for Developers](https://developers.facebook.com/apps/). Enable the use case for the platform you want. With a development app, use an eligible administrator, developer or accepted test account. The app may require review or additional access for other users.

| Connection | Credentials | Callback suffix | Permissions |
| --- | --- | --- | --- |
| Instagram Business or Creator | Instagram app ID and secret | /api/oauth/instagram | instagram_business_basic, instagram_business_content_publish |
| Facebook Pages | Facebook app ID and secret | /api/oauth/meta | pages_show_list, pages_read_engagement, pages_manage_posts |
| Threads | Threads app ID and secret | /api/oauth/threads | threads_basic, threads_content_publish |

1. Copy the **full** URL shown on the card into the valid OAuth redirect URIs for that product in Meta. Match the hostname, path, port and trailing slash exactly.
2. Enter the matching **app ID** and **app secret** in that card and click **Save credentials**. Never paste a personal password or a social access token. Keep all secrets out of chat. The local forms encrypt the saved values outside the project. Alternatively, supply the matching variables from .env and restart. Saved card values take precedence locally.
3. Click **Connect** and approve the correct profile or Pages in the provider sign-in window. Select only Pages you manage. Facebook publishing targets Pages. To import linked Instagram profiles, choose **Include linked Instagram accounts** and grant instagram_basic and instagram_content_publish as well.
4. Check **Publishing destinations** for the profile name, ID, status, last connection time and expiry when available. Click **Check connection** to query the provider and confirm the identity without posting. This checks profile access. It cannot prove every publishing permission.
5. Open **Social Media Automation** to verify that the account appears. Repeat for more accounts. If the provider reuses an existing login, switch accounts at the provider or use a separate browser profile and sign in to the dealer dashboard there first.

## Manage access

**Reconnect** updates a matching profile after you authorize it again. Direct Instagram and Threads tokens nearing expiry are refreshed during profile checks or publishing when supported. Expired or revoked accounts need reauthorization. **Disconnect** removes the stored token and cancels queued and scheduled posts for that destination. In-progress work may finish. Revoke the grant with the provider if you also want to withdraw external consent.

**Troubleshooting** — For a redirect error, compare the full URL in Meta and the app, then open the callback without parameters. If the sign-in expires, start again from the card and finish within ten minutes. Use one tab per provider. Keep the app and callback running. If a Page is missing, check your management rights and the Pages selected in the permission dialog. For a failed exchange, verify the correct product credentials, accepted tester role and permissions.

## Hosted environment later

Use the app ID and secret pairs INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET, META_APP_ID / META_APP_SECRET and THREADS_APP_ID / THREADS_APP_SECRET. Set NEXTAUTH_URL to the production HTTPS origin. The hosted routes use that origin with the same callback suffixes. Complete required provider review, privacy and deletion obligations before public use.

[Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) · [Facebook Pages](https://developers.facebook.com/docs/pages-api/getting-started/) · [Threads OAuth](https://developers.facebook.com/documentation/threads/get-started/get-access-tokens-and-permissions) · [Meta Threads local setup](https://github.com/fbsamples/threads_api) · [ngrok CLI](https://ngrok.com/docs/agent/cli)
