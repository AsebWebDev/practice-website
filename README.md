# Practice website

Website for a dental practice: a static [Astro](https://astro.build) site with a few Azure Functions behind `/api`, hosted on Azure Static Web Apps.

## Requirements

- Node 24 and pnpm (version in `package.json`)
- For the API only: Node 22, because Azure runs the functions on Node 22 and the Functions Core Tools refuse newer versions

## Keeping IDs and keys out of the repository

This repository is public. `pnpm install` enables a pre-commit hook (the `prepare` script sets `core.hooksPath` to `scripts/git-hooks`). It refuses a commit that contains an Azure ID (subscription, tenant or object ID), a storage account key, or a Terraform file with real values (`*.tfvars`, `*.tfbackend`, `*.tfstate`), even one force-added past `.gitignore`. CI runs the same check (`pnpm check:sensitive`) over all tracked files. GitHub secret scanning with push protection is enabled as well and refuses pushes that contain known secret formats, such as storage keys, from any machine.

## Checks

CI runs these commands:

```bash
pnpm check:sensitive
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e     # Playwright with axe against the built site; needs `pnpm exec playwright install chromium` once
```

`pnpm build` builds the site into `dist/`, fails if a page contains inline scripts or styles (they would break the Content-Security-Policy), and bundles each function into `api/dist/`.

## Running the site with the API locally

The [Static Web Apps CLI](https://github.com/Azure/static-web-apps-cli) emulates sign-in, roles and `/api`. It needs the [Azure Functions Core Tools](https://github.com/Azure/azure-functions-core-tools) v4 on the `PATH`, running under Node 22.

```bash
pnpm build
cp api/local.settings.example.json api/local.settings.json
swa start dist --api-location api
```

The site is then at http://localhost:4280. Sign in with a made-up user at http://localhost:4280/.auth/login/aad and give it the role `editor` to open `/pflege/`.

[Azurite](https://github.com/Azure/Azurite) stands in for Azure Table Storage:

```bash
docker run --rm -p 127.0.0.1:10002:10002 \
  mcr.microsoft.com/azure-storage/azurite@sha256:830430c1da1a2d537e08f3e6764dd1f5ae00cf0346bcaf625b968ec3f0971fd5 \
  azurite-table --tableHost 0.0.0.0
```

The digest pins Azurite 3.37.0.

## Content

Services and practice details live in `src/content/` and are checked against `src/content/schema.ts` at build time. A file that fails the check stops the build, and the published site stays as it is.

Opening hours and notices exist only in Azure Table Storage: they are edited on `/pflege/`, and the site loads them from `/api/content`. The repository holds none (`opening-hours.json` is `null`, `notices.json` is empty), so the site never shows hours the practice did not enter. Without hours the page asks visitors to call.

To put the saved state into the HTML as well, run `CONTENT_URL=https://<site>/api/content pnpm fetch-content` before `pnpm build`. It overwrites the two JSON files in the working tree, so it is meant for CI. When the API does not answer or answers with invalid content, it fails, and the deployment stops with the running site left as it is. The first deployment to a new Static Web App has no API to ask yet; start the deploy workflow by hand with `first_deploy` ticked.

## Infrastructure

`infra/` describes the Azure resources with Terraform: a resource group, a storage account with the `content` table, the Static Web App (Free plan) with the storage connection as app setting, and a monthly budget alert.

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars          # fill in; ignored by git
cp backend.tfbackend.example prod.tfbackend          # fill in; ignored by git
terraform init -backend-config=prod.tfbackend
terraform plan -out=site.tfplan
terraform apply site.tfplan
```

Plan again right before every apply. The state lives in a storage account in the practice's subscription (with versioning), created once by hand, because the storage for the state cannot be described in the state it holds. It contains the storage key and the deployment token, so it never goes into the repository. The budget amount is a variable (`budget_amount`).

Static Web Apps exists in few regions, and West Europe only accepts tenants that are new to it after a request to Microsoft support. `static_web_app_location` can point elsewhere until that is settled.

The practice's own domain is set with `custom_domain` (the `www` name). Set its CNAME to the Static Web App's default host name at the registrar first: Azure checks it when the domain is added, then issues the certificate itself. The bare domain cannot carry a CNAME, so the registrar forwards it to `www`.

## Deploying

`.github/workflows/deploy-azure.yml` deploys `main` on every merge and every night, so content saved through `/pflege` also ends up in the built pages. It stays off until the repository variable `AZURE_SITE_URL` is set, and reads the deployment token from the secret `AZURE_STATIC_WEB_APPS_TOKEN`.

To deploy from a machine, for example to a test Static Web App:

```bash
pnpm build && pnpm build:api-deploy
export SWA_DEPLOYMENT_TOKEN=...   # from the portal or `az staticwebapp secrets list`; never commit it
sh scripts/deploy-azure.sh
```

Under Git Bash on Windows, also set `MSYS_NO_PATHCONV=1` and `WORKSPACE_MOUNT` to the repository as a Windows path (`C:/...`). Otherwise Git Bash rewrites the container's paths into Windows paths and Docker refuses them.
