const MAX_TITLES = 3;

/**
 * The drawer row's line about the nodes that override the setting further (Decision 9,
 * placeholder): "1 node overrides this further: <title>", "<n> nodes override this further:
 * <first 3 titles> and <n> more".
 */
export class DownstreamOverridesText {
    private constructor(private readonly titles: string[]) {}

    static from(titles: string[]): DownstreamOverridesText {
        return new DownstreamOverridesText([...titles]);
    }

    /** Null without any node. */
    get text(): string | null {
        const count = this.titles.length;
        if (count === 0) {
            return null;
        }
        if (count === 1) {
            return `1 node overrides this further: ${this.titles[0]}`;
        }
        const shown = this.titles.slice(0, MAX_TITLES);
        const rest = count - MAX_TITLES;
        const more = rest > 0 ? ` and ${rest} more` : "";
        return `${count} nodes override this further: ${shown.join(", ")}${more}`;
    }
}
