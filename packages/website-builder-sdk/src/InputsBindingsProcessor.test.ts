import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { InputsBindingsProcessor } from "./InputBindingsProcessor.js";
import type { InputAstNode } from "~/ComponentManifestToAstConverter.js";
import type { DocumentElementBindings } from "~/types.js";
import { ElementFactory } from "~/ElementFactory.js";

describe("InputsBindingsProcessor", () => {
    // Example simple AST (you can expand as needed)
    const simpleAst: InputAstNode[] = [
        {
            name: "title",
            type: "text",
            list: false,
            path: "title",
            renderer: { name: "", settings: {} },
            children: [],
            input: {
                type: "text",
                name: "title",
                label: "Title"
            }
        },
        {
            name: "items",
            type: "object",
            list: true,
            path: "items",
            renderer: { name: "", settings: {} },
            children: [
                {
                    name: "label",
                    type: "text",
                    list: false,
                    path: "items.label",
                    renderer: { name: "", settings: {} },
                    children: [],
                    input: {
                        type: "text",
                        name: "label",
                        label: "Label"
                    }
                }
            ],
            input: {
                type: "object",
                name: "items",
                list: true,
                fields: [
                    {
                        type: "text",
                        name: "label",
                        label: "Label"
                    }
                ]
            }
        }
    ];

    const withSlotAst: InputAstNode[] = [
        {
            path: "children",
            renderer: { name: "", settings: {} },
            children: [],
            name: "children",
            type: "slot",
            list: false,
            input: {
                type: "slot",
                name: "children",
                label: "Children"
            }
        }
    ];

    const breakpoints = ["desktop", "tablet", "mobile"];

    const baseBindings: DocumentElementBindings = {
        inputs: {
            title: { id: "title", static: "Base Title", type: "text" },
            "items/0/label": {
                id: "label0",
                static: "Base Label 1",
                type: "text"
            },
            "items/1/label": {
                id: "label1",
                static: "Base Label 2",
                type: "text"
            }
        },
        styles: {}
    };

    const overrides: DocumentElementBindings["overrides"] = {
        tablet: {
            inputs: {
                title: { id: "title", static: "Tablet Title", type: "text" },
                "items/0/label": {
                    id: "label0",
                    static: "Tablet Label 1",
                    type: "text"
                }
            }
        },
        mobile: {
            inputs: {
                title: { id: "title", static: "Mobile Title", type: "text" }
            }
        }
    };

    const getInputsBindingsProcessor = (
        bindings: DocumentElementBindings = baseBindings,
        ast = simpleAst
    ) => {
        const elementFactory = new ElementFactory({
            "Webiny/GridColumn": {
                name: "Webiny/GridColumn",
                label: "Column",
                tags: [],
                acceptsChildren: true,
                inputs: [
                    {
                        type: "slot",
                        list: true,
                        renderer: "Webiny/Slot",
                        name: "children",
                        defaultValue: []
                    }
                ]
            }
        });
        const processor = new InputsBindingsProcessor(
            "elementId",
            ast,
            breakpoints,
            bindings,
            elementFactory
        );

        return { processor, bindings };
    };

    describe("the id of a responsive input's override", () => {
        const responsiveAst: InputAstNode[] = [
            {
                ...simpleAst[0],
                input: { ...simpleAst[0].input, responsive: true }
            }
        ];
        const mobileTitle = (bindings: DocumentElementBindings) => {
            const { processor } = getInputsBindingsProcessor(bindings, responsiveAst);
            const document: any = {
                bindings: { elementId: structuredClone(bindings) }
            };
            processor.createUpdate({ title: "Mobile Title" }, "mobile").applyToDocument(document);
            return document.bindings.elementId.overrides.mobile.inputs.title;
        };

        it("is the id of the binding the breakpoint inherited from", () => {
            const title = mobileTitle({
                inputs: { title: { id: "desktop-id", static: "Base", type: "text" } },
                overrides: {
                    tablet: {
                        inputs: {
                            title: { id: "tablet-id", static: "Tablet", type: "text" }
                        }
                    }
                },
                styles: {}
            });

            expect(title).toMatchObject({ id: "tablet-id", static: "Mobile Title" });
        });

        it("is the id the breakpoint resolved to, even from a binding without a value", () => {
            const title = mobileTitle({
                inputs: { title: { id: "desktop-id", static: "Base", type: "text" } },
                overrides: {
                    tablet: {
                        inputs: { title: { id: "tablet-id", type: "text" } as any }
                    }
                },
                styles: {}
            });

            expect(title).toMatchObject({ id: "tablet-id", static: "Mobile Title" });
        });

        it("keeps an existing override's id", () => {
            const title = mobileTitle({
                inputs: { title: { id: "desktop-id", static: "Base", type: "text" } },
                overrides: {
                    mobile: {
                        inputs: { title: { id: "mobile-id", static: "Old", type: "text" } }
                    }
                },
                styles: {}
            });

            expect(title).toMatchObject({ id: "mobile-id", static: "Mobile Title" });
        });
    });

    it("toDeep should convert flat bindings to nested object", () => {
        const { processor } = getInputsBindingsProcessor();

        const deep = processor.toDeepInputs(baseBindings.inputs ?? {});
        expect(deep).toEqual({
            title: "Base Title",
            items: [{ label: "Base Label 1" }, { label: "Base Label 2" }]
        });
    });

    it("applyInputs should assign base breakpoint inputs correctly", () => {
        const { processor } = getInputsBindingsProcessor();

        const newInputs = {
            title: "New Base Title",
            items: [{ label: "New Label 1" }, { label: "New Label 2" }]
        };

        const updater = processor.createUpdate(newInputs, "mobile");
        const rebuilt: any = {
            bindings: { elementId: { inputs: {}, styles: {} } }
        };
        updater.applyToDocument(rebuilt);

        const elementBindings = rebuilt.bindings.elementId;

        expect(elementBindings.inputs.title.static).toBe("New Base Title");
        expect(elementBindings.inputs["items/0/label"].static).toBe("New Label 1");
        expect(elementBindings.inputs["items/1/label"].static).toBe("New Label 2");
        expect(elementBindings.overrides).toBeUndefined();
    });

    it("applyInputs should create the bindings of an element stored without any", () => {
        const { processor } = getInputsBindingsProcessor({});

        const updater = processor.createUpdate({ title: "New Title" }, "desktop");
        const rebuilt: any = { bindings: {} };
        updater.applyToDocument(rebuilt);

        expect(rebuilt.bindings.elementId.inputs.title.static).toBe("New Title");
    });

    it("applyInputs should assign overrides correctly, skipping inherited values", () => {
        const rawBindings: DocumentElementBindings = {
            inputs: baseBindings.inputs,
            overrides,
            styles: {}
        };
        const { processor } = getInputsBindingsProcessor(rawBindings);

        const newInputs = {
            title: "Mobile Title",
            items: [{ label: "Base Label 1" }, { label: "Base Label 2" }]
        };

        const updater = processor.createUpdate(newInputs, "mobile");
        const rebuilt: any = {
            bindings: { elementId: { inputs: {}, styles: {} } }
        };
        updater.applyToDocument(rebuilt);

        const elementBindings = rebuilt.bindings.elementId;

        expect(elementBindings.inputs.title.static).toBe("Mobile Title");
        // Items are same as base, so should not be in overrides
        expect(elementBindings.overrides?.mobile.inputs?.["items/0/label"]).toBeUndefined();
    });

    it("createPatch should create correct json patch for input changes", () => {
        const rawBindings: DocumentElementBindings = {
            inputs: baseBindings.inputs,
            overrides,
            styles: {}
        };
        const { processor, bindings } = getInputsBindingsProcessor(rawBindings);

        const newInputs = {
            title: "Changed Title",
            items: [{ label: "Changed Label 1" }]
        };

        const updater = processor.createUpdate(newInputs, "mobile");
        const patch = updater.createJsonPatch(bindings);

        // You're seeing the weird `~1` delimiter because that's what fast-json-patch does with indexes.
        expect(patch).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    op: "remove",
                    path: "/inputs/items~11~1label"
                }),
                expect.objectContaining({
                    op: "replace",
                    path: "/inputs/title/static",
                    value: "Changed Title"
                }),
                expect.objectContaining({
                    op: "replace",
                    path: "/inputs/items~10~1label/static",
                    value: "Changed Label 1"
                })
            ])
        );
    });

    it("applyInputs removes keys missing in new inputs", () => {
        const rawBindings: DocumentElementBindings = {
            inputs: {
                ...baseBindings.inputs,
                "some/key": { id: "someKey", static: "toRemove", type: "text" }
            },
            overrides,
            styles: {}
        };
        const { processor } = getInputsBindingsProcessor(rawBindings);

        const newInputs = {
            title: "Base Title",
            items: [{ label: "Base Label 1" }, { label: "Base Label 2" }]
        };

        const updater = processor.createUpdate(newInputs, "mobile");
        const rebuilt: any = {
            bindings: { elementId: { inputs: {}, styles: {} } }
        };
        updater.applyToDocument(rebuilt);

        const elementBindings = rebuilt.bindings.elementId;

        expect(elementBindings.inputs["some/key"]).toBeUndefined();
    });

    it("createUpdate should apply correct changes to the document", () => {
        const rawBindings: DocumentElementBindings = {
            inputs: baseBindings.inputs,
            overrides,
            styles: {}
        };
        const { processor } = getInputsBindingsProcessor(rawBindings, [
            ...simpleAst,
            ...withSlotAst
        ]);

        const deepInputs = processor.toDeepInputs(rawBindings.inputs!);

        deepInputs.items.push({ label: "New Label 1" });
        deepInputs.children = {
            action: "CreateElement",
            params: {
                component: "Webiny/GridColumn"
            }
        };

        const updater = processor.createUpdate(deepInputs, "mobile");
        const rebuilt: any = {
            bindings: { elementId: { inputs: {}, styles: {} } },
            elements: {}
        };
        updater.applyToDocument(rebuilt);

        expect(rebuilt.bindings.elementId.inputs).toMatchObject({
            title: { id: "title", static: "Base Title", type: "text" },
            "items/0/label": {
                id: "label0",
                static: "Base Label 1",
                type: "text"
            },
            "items/1/label": {
                id: "label1",
                static: "Base Label 2",
                type: "text"
            },
            "items/2/label": {
                id: expect.any(String),
                static: "New Label 1",
                type: "text"
            },
            children: {
                id: expect.any(String),
                static: expect.any(String),
                type: "slot"
            }
        });
    });
});
