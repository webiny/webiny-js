import type { FakeContext } from "./types.js";

export const tagTransformer = (ctx: FakeContext): void => {
    ctx.emit(`TAG:${ctx.record.id}`);
};
