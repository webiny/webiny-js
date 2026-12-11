export const NODE_VERSION = 24;

export const NODE_OPTIONS = "--max_old_space_size=4096";

export const AWS_REGION = "eu-central-1";

// GitHub-hosted runners. To use Blacksmith, set it to "blacksmith-4vcpu-ubuntu-2404".
export const DEFAULT_RUNNER = "ubuntu-latest";

// Pushes and PRs made with this token show up as webiny-bot. Falls back to `GH_TOKEN`, whose owner
// they then show up as, while the `WEBINY_BOT_GITHUB_TOKEN` secret is not set.
export const WEBINY_BOT_TOKEN = "${{ secrets.WEBINY_BOT_GITHUB_TOKEN || secrets.GH_TOKEN }}";
