import * as pulumi from "@pulumi/pulumi";

export interface CreatedResource {
    type: string;
    name: string;
    inputs: Record<string, any>;
}

interface PulumiProgram {
    run(params: never): unknown;
}

/* Runs a real app's whole program, with Pulumi creating nothing, and returns what it would create. */
export const runPulumiProgram = async (createProgram: () => PulumiProgram) => {
    const created: CreatedResource[] = [];
    await pulumi.runtime.setMocks(
        {
            newResource: ({ type, name, inputs }) => {
                created.push({ type, name, inputs });
                const state = {
                    ...inputs,
                    arn: `arn:${name}`,
                    endpoint: `${name}.endpoint`,
                    versionId: `${name}-version`,
                    functionUrl: `https://${name}.lambda-url.aws/`
                };
                return { id: `${name}-id`, state };
            },
            call: ({ inputs }) => ({
                ...inputs,
                accountId: "123456789012",
                versionActual: "17.4",
                names: ["eu-central-1a", "eu-central-1b", "eu-central-1c"]
            })
        },
        "webiny",
        "dev"
    );

    const outputs = await pulumi.runtime.runInPulumiStack(async () => {
        return createProgram().run({ env: "dev", variant: "" } as never);
    });
    // A resource whose inputs come from other resources is still being registered at this point.
    await pulumi.runtime.disconnect();

    const ofType = (type: string) => created.filter(resource => resource.type === type);
    return { created, ofType, outputs: outputs as Record<string, unknown> | undefined };
};
