# Discord-Assitant

A Discord User-Installed App built as a Cloudflare Worker. Discord sends HTTP
interactions to the Worker; `/certify` records a completion in the bound Google
Sheet through a Google Apps Script Web App. There is no Discord Gateway
connection or Google Cloud service account.

## Project layout

- `src/index.js` verifies Discord Ed25519 signatures and routes interactions.
- `src/commands/` contains the slash-command registry and `/certify`.
- `src/services/appsScript.js` calls Apps Script and edits the deferred response.
- `scripts/register-commands.js` registers global User Install commands.
- `apps-script/` contains the Apps Script source and clasp manifest.
- `.github/workflows/deploy-apps-script.yml` pushes Apps Script changes from `main`.
- `.github/workflows/register-discord-commands.yml` registers commands on pushes to `main`.

## 1. Prepare Apps Script and clasp

1. Enable the **Google Apps Script API** in the Apps Script user settings:
   <https://script.google.com/home/usersettings>. This is separate from enabling
   an Apps Script API in a Google Cloud project.
2. In the repository root, authenticate locally with `npx clasp login` (or
   install clasp with `npm install --global @google/clasp` and run `clasp login`).
3. Open the target spreadsheet, **Corporal Group 5 Database**, and create/open
   its bound Apps Script project. Copy the Script ID from **Project Settings**.
4. Copy `.clasp.json.example` to `.clasp.json` and replace
   `YOUR_APPS_SCRIPT_ID` with that ID. The `rootDir` must remain `apps-script`.
   Commit `.clasp.json` to the repository so the workflow knows which script to
   push; it contains the script ID, not your clasp login credentials.
5. From the repository root, run `clasp push --force` to push the Apps Script
   source for initial setup.
6. In the Apps Script editor, deploy **New deployment → Web app**. Choose
   **Execute as: Me** and **Who has access: Anyone**. Deploy and authorize the
   script, then copy its Web App URL.
7. In **Project Settings → Script properties**, add `WEBHOOK_SECRET` with a
   long random value. Use the same value as the Worker secret below.

To let GitHub Actions push future edits, add repository secrets:

- `CLASPRC_JSON`: the complete contents of your local `~/.clasprc.json`.
- `CLASP_DEPLOYMENT_ID` (optional): the existing Web App deployment ID. When
  supplied, the workflow updates that deployment after pushing source. The URL
  and deployment ID are available in the Apps Script **Deployments** dialog.

The workflow runs on pushes to `main` that change `apps-script/**`,
`.clasp.json`, or the workflow itself. Keep `.clasprc.json` and any local
credentials out of Git.

## 2. Configure and deploy the Worker

Install dependencies and deploy from the repository root:

```sh
npm install
npx wrangler deploy
```

Set each Cloudflare secret. `DISCORD_TOKEN` is used for command registration;
the Worker uses the application ID to edit interaction responses.

```sh
npx wrangler secret put DISCORD_PUBLIC_KEY
npx wrangler secret put DISCORD_TOKEN
npx wrangler secret put DISCORD_APPLICATION_ID
npx wrangler secret put APPS_SCRIPT_URL
npx wrangler secret put WEBHOOK_SECRET
```

Use the Discord application's **Public Key**, bot token, application ID, the
deployed Apps Script Web App URL, and the same `WEBHOOK_SECRET` value set in
Apps Script. Deploy again if you change Worker secrets or configuration.

## 3. Configure Discord and register `/certify`

1. In the Discord Developer Portal, enable **User Install** in installation
   settings and enable the `applications.commands` scope for it.
2. Paste the deployed Worker URL into **General Information → Interactions
   Endpoint URL**. Discord validates it by sending a signed `PING`.
3. Register the global command using the application ID and bot token:

   ```sh
   DISCORD_APPLICATION_ID="your-application-id" \
   DISCORD_TOKEN="your-bot-token" \
   npm run register-commands
   ```

For automatic registration on every push to `main`, add the repository secrets
`DISCORD_APPLICATION_ID` and `DISCORD_TOKEN` in GitHub Actions settings. Use
the application ID and bot token for the same Discord application. The
workflow replaces that application's global commands with the commands in this
repository.

The registration script sets `integration_types: [1]` and
`contexts: [0, 1, 2]`. `/certify` accepts a user and one of the nine fixed
certification events. The Worker defers an ephemeral response immediately,
then records the checkbox and edits the original response with the updated
cell.

The Apps Script searches names in column B from row 4, case-insensitively and
after trimming. New entries use the first empty B cell and copy the E:M
validation from row 4 before initializing those checkboxes to `false`.

## Updating the Apps Script Web App

After the initial deployment, configure `CLASP_DEPLOYMENT_ID` in GitHub to have
the workflow update the existing Web App deployment automatically. If that
secret is not set, workflow runs only push source; create a new Web App
deployment manually when needed. The Worker URL configured in Discord does not
change when the Apps Script deployment URL is updated in place.
