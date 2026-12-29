# Natural Systems deployment

Cloudflare Pages serves [Natural Systems](https://lab.sidaroth.no) from the [configured output directory](../wrangler.jsonc). WebGPU runs in the browser. The lab needs no backend bindings or deployment token in the build environment.

## Git integration

The Pages project watches Sidaroth/kit directly through the Cloudflare GitHub integration.

| Setting | Value |
| --- | --- |
| Pages project | `sidaroth-lab` |
| Production branch | `feat/natural-systems-lab` |
| Production builds | Automatic on push |
| Non-production builds | Disabled |
| Root | Repository root |
| Build | `pnpm run lab:build` |
| Output directory | `apps/natural-systems/dist` |
| Build environment | `NODE_VERSION=24`, `PNPM_VERSION=10.28.2` |

Keep dependency installation enabled and include shared library changes in the trigger. Pages publishes successful builds automatically. The custom domain uses a CNAME from `lab.sidaroth.no` to `sidaroth-lab.pages.dev`. Manage it in Pages under Custom domains.

Once `main` contains the lab and its build configuration, switch the production branch in Pages and verify a successful deployment before deleting the feature branch.

## Verification

1. From the root run `pnpm install --frozen-lockfile`, then `pnpm run lab:build`. This builds dependencies first and runs type checks, tests and lint.
2. Run `pnpm run lab:preview` to serve the production assets locally with Wrangler.
3. Match the build commit to the GitHub branch tip. Check HTTPS, the root HTML, its hashed JS and CSS, and a missing URL. The development smoke page must return 404.
4. In a WebGPU browser open the inspector, step once and confirm the tick changes. Check the next push triggers its own successful Cloudflare build.

For recovery, pause automatic builds, roll back to the last working deployment of this Pages project only, revert the offending GitHub change and re-enable builds after verification.

[Pages branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
