#!/bin/sh
# Uploads dist/ and api-deploy/ to Azure Static Web Apps.
#
# Runs Microsoft's deploy client from its container image, pinned by digest,
# instead of the official GitHub Action: the action pulls the image by the
# moving tag "stable", so what runs could change without a change here.
# The variables below are the ones the action passes to the same client.
#
# Needs SWA_DEPLOYMENT_TOKEN in the environment. Run from the repository root
# after pnpm build and pnpm build:api-deploy.
set -eu

# staticappsclient, built 2026-10-29. Update after checking a newer build.
image=mcr.microsoft.com/appsvc/staticappsclient@sha256:026b202feacf67ec0acd4846a1d17953f6c3c8ff912a1c0ec29aa6000a495f12

: "${SWA_DEPLOYMENT_TOKEN:?SWA_DEPLOYMENT_TOKEN is not set}"

# Passed by name, so the token never appears on a command line.
export INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN="$SWA_DEPLOYMENT_TOKEN"

docker run --rm \
  --volume "${WORKSPACE_MOUNT:-$PWD}:/github/workspace" \
  --workdir /github/workspace \
  --env GITHUB_WORKSPACE=/github/workspace \
  --env GITHUB_REPOSITORY="${GITHUB_REPOSITORY:-local}" \
  --env GITHUB_SHA="${GITHUB_SHA:-local}" \
  --env GITHUB_REF="${GITHUB_REF:-refs/heads/main}" \
  --env GITHUB_EVENT_NAME="${GITHUB_EVENT_NAME:-workflow_dispatch}" \
  --env INPUT_ACTION=upload \
  --env INPUT_APP_LOCATION=dist \
  --env INPUT_API_LOCATION=api-deploy \
  --env INPUT_SKIP_APP_BUILD=true \
  --env INPUT_SKIP_API_BUILD=true \
  --env INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN \
  --entrypoint sh \
  "$image" -c 'cd /bin/staticsites && ./StaticSitesClient upload'
