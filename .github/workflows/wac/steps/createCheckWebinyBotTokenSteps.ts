interface CreateCheckWebinyBotTokenStepsParams {
    // What the job makes with WEBINY_BOT_TOKEN, for the warning. For example "release PR".
    makes: string;
    if?: string;
}

/**
 * Warns when `WEBINY_BOT_GITHUB_TOKEN` is not set, so `WEBINY_BOT_TOKEN` falls back to `GH_TOKEN`
 * and the job acts as that token's owner instead of webiny-bot. Add it to each job that makes a
 * PR, a commit, a tag or a release with `WEBINY_BOT_TOKEN`. Jobs that only edit a PR body or a
 * status comment (through `prBodyEnv`) don't get it: one warning per run is enough.
 */
export const createCheckWebinyBotTokenSteps = ({
    makes,
    if: condition
}: CreateCheckWebinyBotTokenStepsParams) => {
    const step: Record<string, unknown> = {
        name: "Check webiny-bot token",
        env: { WEBINY_BOT_GITHUB_TOKEN: "${{ secrets.WEBINY_BOT_GITHUB_TOKEN }}" },
        run: [
            'if [ -z "$WEBINY_BOT_GITHUB_TOKEN" ]; then',
            `  echo "::warning::WEBINY_BOT_GITHUB_TOKEN is not set. The ${makes} will be made with GH_TOKEN, as its owner."`,
            "fi"
        ].join("\n")
    };
    if (condition) {
        step.if = condition;
    }

    return [step];
};
