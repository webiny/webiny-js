interface CreateCheckWebinyBotTokenStepsParams {
    // What the job does with WEBINY_BOT_TOKEN, for the warning. For example "release PR".
    opens: string;
    if?: string;
}

/**
 * Warns when `WEBINY_BOT_GITHUB_TOKEN` is not set, so `WEBINY_BOT_TOKEN` falls back to `GH_TOKEN`
 * and the job acts as that token's owner instead of webiny-bot. Add it to every job that uses
 * `WEBINY_BOT_TOKEN`.
 */
export const createCheckWebinyBotTokenSteps = ({
    opens,
    if: condition
}: CreateCheckWebinyBotTokenStepsParams) => {
    const step: Record<string, unknown> = {
        name: "Check webiny-bot token",
        env: { WEBINY_BOT_GITHUB_TOKEN: "${{ secrets.WEBINY_BOT_GITHUB_TOKEN }}" },
        run: [
            'if [ -z "$WEBINY_BOT_GITHUB_TOKEN" ]; then',
            `  echo "::warning::WEBINY_BOT_GITHUB_TOKEN is not set. The ${opens} will be opened with GH_TOKEN, as its owner."`,
            "fi"
        ].join("\n")
    };
    if (condition) {
        step.if = condition;
    }

    return [step];
};
