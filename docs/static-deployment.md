# HRMS static deployment (Hostinger)

The same manual workflow deploys to QA or PROD. It builds the React/Vite frontend only, on GitHub Actions, using the committed pnpm lockfile and Node 22. No backend deployment, SSH password, or Node process on Hostinger is required.

## One-time GitHub setup

See the [README deployment instructions](../README.md#deploy-hrms-to-qa-and-prod-hostinger) for the step-by-step GitHub configuration.

Repository Settings → Environments: create **QA** and **PROD**. In each environment, restrict deployment branches to `main` before adding credentials. For PROD, configure a required reviewer and prevent self-review/bypass where supported. Do not put production credentials at repository scope. Protect main and review changes to workflows.

Use the same names in both environments, but set the actual values independently.

| Environment variable | Value |
| --- | --- |
| VITE_API_URL | Absolute HTTPS backend base URL ending in /api (or /api/), without credentials or query string |
| SSH_HOST | Hostinger SSH IP/hostname |
| SSH_PORT | Actual SSH port shown in hPanel (usually 65002) |
| SSH_USER | Hostinger SSH username |
| DEPLOY_PATH | Existing absolute site root, e.g. /home/u123456789/domains/qa.example.com/public_html |

| Environment secret | Value |
| --- | --- |
| SSH_PRIVATE_KEY | Dedicated non-interactive deployment private key for this target |
| SSH_KNOWN_HOSTS | Verified OpenSSH known_hosts entry for the exact hostname/IP and port |

Generate a separate key pair for each environment on a trusted workstation and register the public key in hPanel. Never commit keys or paste them into an issue/PR. For known_hosts, collect the server's public host key with ssh-keyscan and compare its fingerprint with the hPanel SSH Access fingerprint before saving it. Do not disable host verification. Separate SSH users/hosting accounts are preferable for isolation; different keys on the same shared hosting user do not restrict filesystem access to one website.

Confirm the QA and PROD site roots and API URLs are distinct. The workflow only accepts the usual Hostinger /home/.../domains/.../public_html path layout (including nested subdirectories); if hPanel shows a different layout, review and adapt the validation before deployment. Both roots must already exist and be writable.

VITE_API_URL is public browser configuration, not a credential. Existing shell environment values override Vite's checked-in .env. The workflow forces the leave and attendance mock flags off for both targets and fails if the API URL is missing or invalid. This does not change local development behavior. Review the tracked .env in this public repository separately to ensure it contains no credentials. Biometric-device services also contain localhost URLs; confirm whether they intentionally address a local device agent before changing them.

## Hostinger SPA setup

HRMS uses BrowserRouter. Configure both website roots to serve index.html for client-side routes. If using Apache/LiteSpeed, merge the following into the existing .htaccess after reviewing existing rules, rather than overwriting them:

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]
```

If appropriate, exclude server-managed routes from the fallback. The workflow deliberately preserves .htaccess. Confirm both frontend and backend use HTTPS and each backend permits its matching frontend origin (CORS).

## Run the workflow

Once reviewed and merged to main, go to Actions → Deploy HRMS static website → Run workflow.

1. Select main and choose QA, then click Run workflow. A successful build automatically uploads to the QA website. There is no build-only option. The build artifact is retained for 14 days.
2. Check the login page, refresh a deep link, and verify the backend origin using browser Network tools.
3. Record the QA-tested commit. When that same commit is at main, select PROD and run the deployment after approval. If main has moved, retest QA on the new commit before deploying PROD. The workflow rebuilds for each environment and does not enforce QA promotion automatically.

The upload uses rsync over strictly verified SSH, transfers assets before index.html, and does not use --delete. Existing server files and old hashed assets remain; arrange periodic reviewed cleanup separately. Existing public files with matching names can be replaced. Back up the existing site before first upload. There is no atomic whole-site swap, automatic rollback, or automated browser smoke test. Keep the previously deployed artifact for recovery; restoring it requires a separately authorized upload.

Do not run the workflow until GitHub environment protections and the matching Hostinger configuration have been set up. The workflow has not been tested against the actual hosting accounts.
