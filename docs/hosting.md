# Hosting

Where the project runs, what it costs, and how to move it without a rewrite. Skip this file if the project is a library with nothing to host. Plan limits change often, so cite the page and the date for every number.

## What actually costs resources

| Piece | What it consumes | Weight |
| --- | --- | --- |

## Options compared

| Option | Cost | Relevant limits | Commercial use | Notes |
| --- | --- | --- | --- | --- |

## Decision

What was chosen, the reason, and the exit path. Build the exit path (a container image, a second target) in CI from the start, so it is tested before it is needed.

## Platform caveats

Write each caveat as something to check, not something assumed. Cases that applied to a previous project and are worth checking again:

1. A free tier can be non-commercial only. Ads and possibly donations need a paid plan or another host.
2. A free endpoint that fetches or proxies anything can be abused. Defenses that do not depend on the platform come first (same-origin checks, size caps, timeouts); a platform rate-limit rule exists only on that platform, so a self-hosted copy needs its own limit.
3. Hitting a plan limit can pause the project. Say what happens, and do not promise an alert unless someone can read that it is set.
4. A body size limit that belongs to the platform is not the product's limit. Keep the product's own cap in configuration.

## Reviewing pull requests from forks

If the host builds fork PRs, keep its fork protection on. Authorize a fork's deployment only after reading the diff, especially the host config, server code and the dependency manifest: authorizing runs the fork's code with the project's environment variables.

## Secrets and environment variables

- Mark every variable that holds a secret as sensitive (write-only) on the host.
- Keep host team ids, project ids and slugs out of repo files: the repository goes public.
- A bypass or automation token created for testing is revoked when the test ends.

## Portable layout

How the code is split so that leaving the host means swapping one entry file.

## When to move, and where

| Trigger | Target |
| --- | --- |

## Sources

Links with the access date.
