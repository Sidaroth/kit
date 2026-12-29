# Natural Systems deployment

The [Wrangler configuration](../wrangler.jsonc) targets a dedicated static Worker named `sidaroth-lab`. Only `apps/natural-systems/dist` is published at `lab.sidaroth.no`. The existing website and API are separate. No database, user secrets or backend bindings are needed.

## Git integration

Connect **Sidaroth/kit** in Cloudflare Workers Builds. Limit GitHub access to this repository. Use the following settings for the initial lab channel.

| Setting | Value |
| --- | --- |
| Worker | `sidaroth-lab` |
| Production branch | `feat/natural-systems-lab` |
| Production builds | Automatic on push |
| Non-production builds | Disabled |
| Root | Repository root |
| Build | `pnpm run lab:build` |
| Deploy | `pnpm run lab:deploy` |
| Build environment | `NODE_VERSION=24`, `PNPM_VERSION=10.28.2` |

Keep dependency installation enabled. Use the committed lockfile. Include library edits in the trigger because the app compiles shared packages. Before first activation verify that the hostname is available in the sidaroth.no zone. Stop on an unrelated existing record. The Worker custom domain handles routing and TLS. Keep deployment credentials in Cloudflare. No parallel GitHub Actions deploy job is needed.

After the lab reaches main, change the production branch in the Worker build settings before deleting the feature branch. Only do this once main contains the lab and its deployment configuration.

## Verification

1. From the root run `pnpm install --frozen-lockfile`, then `pnpm run lab:build`. This builds dependencies first and runs type checks, tests and lint.
2. Run `pnpm exec wrangler deploy --dry-run` to check the static Worker without publishing. Use `pnpm exec wrangler dev --local` for the production assets on localhost.
3. Match the build commit to the GitHub branch tip. Check HTTPS, the root HTML, its hashed JS and CSS, and a missing URL. The development smoke page must return 404.
4. In a WebGPU browser open the inspector, step once and confirm the tick changes. Check the next push triggers its own successful Cloudflare build.

For recovery, pause automatic builds, roll back to the last working deployment of this Worker only, revert the offending GitHub change and re-enable builds after verification.

[Cloudflare build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Branch triggers](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)
