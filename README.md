# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## Deploy HRMS to QA and PROD (Hostinger)

The same GitHub Actions workflow builds the Vite frontend and uploads `dist/` to the selected Hostinger website over SSH. Deployment is manual and restricted to the `main` branch.

### 1. Create GitHub Environments

1. Open [Settings → Environments](https://github.com/Pinnacle-Systems/HRMS/settings/environments).
2. Click **New environment**, enter `QA`, and configure the environment.
3. Under **Deployment branches and tags**, choose **Selected branches and tags**, add a branch rule for `main` only, and save it.
4. Repeat for `PROD`. For production, enable required reviewers and prevent self-review/bypass where supported.

Configure the branch restrictions before adding SSH credentials. Protect `main` and review changes to deployment workflows.

### 2. Configure environment variables

Open each environment and select **Add environment variable** under **Environment variables**. Use the same variable names in QA and PROD with the corresponding environment-specific values.

| Variable | QA example | PROD example |
| --- | --- | --- |
| `VITE_API_URL` | `https://qa-api.example.com/api` | `https://api.example.com/api` |
| `SSH_HOST` | QA SSH IP or hostname | PROD SSH IP or hostname |
| `SSH_PORT` | `65002` | `65002` |
| `SSH_USER` | QA SSH username | PROD SSH username |
| `DEPLOY_PATH` | `/home/u123456789/domains/qa.example.com/public_html` | `/home/u987654321/domains/hrms.example.com/public_html` |

All values above are examples; use the actual SSH details shown in Hostinger hPanel. Confirm both target paths already exist, are writable, and are distinct. Use the actual SSH port. The API base URL must be HTTPS and end in `/api` (or `/api/`). It is embedded in the frontend during the build and is not a secret.

### 3. Configure environment secrets

In each environment, select **Add environment secret** under **Environment secrets**.

| Secret | Value |
| --- | --- |
| `SSH_PRIVATE_KEY` | Entire dedicated deployment private key, including its BEGIN and END lines |
| `SSH_KNOWN_HOSTS` | Verified OpenSSH known_hosts entry for the target SSH host and port |

Enable SSH access in Hostinger and generate a separate key pair for each environment on a trusted workstation (for example, `ssh-keygen -t ed25519 -f hrms-qa-deploy` and `ssh-keygen -t ed25519 -f hrms-prod-deploy`). Use dedicated non-interactive keys for CI. Register the public key in the corresponding Hostinger account and save only the private key in the matching GitHub environment secret.

Collect the server host key using `ssh-keyscan -p <SSH_PORT> <SSH_HOST>`. Verify its fingerprint against a trusted Hostinger source before storing the output in `SSH_KNOWN_HOSTS`. Do not disable SSH host verification. Never commit private keys or set deployment credentials at repository scope. Separate hosting users/accounts provide stronger isolation than separate keys on one shared SSH user.

### 4. Prepare the Hostinger websites

Ensure both website roots support SSH and rsync. Back up existing website files and configure the SPA rewrite rules so that React Router deep links load correctly. Both websites and their APIs must use HTTPS, and the backends must permit the corresponding frontend origins via CORS.

See [Hostinger deployment details](docs/static-deployment.md#hostinger-spa-setup) for the rewrite example and hosting prerequisites.

### 5. Run a deployment

After the workflow has been reviewed and merged to `main`:

1. Open [Actions](https://github.com/Pinnacle-Systems/HRMS/actions) → **Deploy HRMS static website** → **Run workflow**.
2. Select the `main` branch and choose `QA` or `PROD` as the target.
3. Click **Run workflow**. A successful build automatically uploads to the selected website; there is no separate upload switch.
4. Verify QA first: login page, deep-link refresh and backend API origin. Deploy the same QA-tested commit to PROD after approval; if main has changed, retest QA.

The workflow retains build artifacts for 14 days and uploads assets before index.html without deleting existing server files. See [static deployment guide](docs/static-deployment.md) for safeguards and limitations.
