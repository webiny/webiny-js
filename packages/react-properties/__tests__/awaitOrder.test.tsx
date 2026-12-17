import { describe, it, expect, vi } from "vitest";
import React, { useState } from "react";
import { act, render } from "@testing-library/react";
import {
    AsyncProperties,
    Await,
    ConnectToProperties,
    Properties,
    Property,
    toObject
} from "~/index";
import type { Property as PropertyType } from "~/index";
import { PropertyPriorityProvider } from "~/PropertyPriority";
import { PropertyStore } from "~/domain";
import { getLastCall, flush } from "./utils";

async function flushAsync() {
    await flush();
    await flush();
}

function createDeferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
}

const values = (properties: PropertyType[], name: string) => {
    return (toObject(properties) as Record<string, unknown>)[name];
};

describe("Await keeps its place in the property order", () => {
    it("puts properties written inside an Await where the Await sits among its siblings", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Property name="items" value="a" array root />
                <Await fn={() => deferred.promise}>
                    {val => <Property name="items" value={val} array root />}
                </Await>
                <Property name="items" value="c" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b", "c"]);
    });

    it("keeps the written order of several children of one Await", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Property name="items" value="a" array root />
                <Await fn={() => deferred.promise}>
                    {val => (
                        <>
                            <Property name="items" value={`${val}1`} array root />
                            <Property name="items" value={`${val}2`} array root />
                            <Property name="items" value={`${val}3`} array root />
                        </>
                    )}
                </Await>
                <Property name="items" value="c" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b1", "b2", "b3", "c"]);
    });

    it("keeps the written order with nested Awaits, whichever settles first", async () => {
        const onChange = vi.fn();
        const outer = createDeferred<string>();
        const inner = createDeferred<string>();
        const sibling = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Property name="items" value="1" array root />
                <Await fn={() => outer.promise}>
                    {val => (
                        <>
                            <Property name="items" value={`${val}-before`} array root />
                            <Await fn={() => inner.promise}>
                                {innerVal => <Property name="items" value={innerVal} array root />}
                            </Await>
                            <Property name="items" value={`${val}-after`} array root />
                        </>
                    )}
                </Await>
                <Await fn={() => sibling.promise}>
                    {val => <Property name="items" value={val} array root />}
                </Await>
                <Property name="items" value="5" array root />
            </AsyncProperties>
        );

        await flush();
        sibling.resolve("4");
        await flushAsync();
        outer.resolve("2");
        await flushAsync();
        inner.resolve("3");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual([
            "1",
            "2-before",
            "3",
            "2-after",
            "4",
            "5"
        ]);
    });

    it("keeps the written order inside a parent property", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Property name="group" root>
                    <Property name="items" value="a" array />
                    <Await fn={() => deferred.promise}>
                        {val => <Property name="items" value={val} array />}
                    </Await>
                    <Property name="items" value="c" array />
                </Property>
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();

        expect(toObject(getLastCall(onChange))).toEqual({ group: { items: ["a", "b", "c"] } });
    });

    it("lets before / after inside an Await decide placement", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Property id="a" name="items" value="a" array root />
                <Property id="b" name="items" value="b" array root />
                <Await fn={() => deferred.promise}>
                    {() => (
                        <>
                            <Property name="items" value="before-a" array root before="a" />
                            <Property name="items" value="after-a" array root after="a" />
                            <Property name="items" value="slot" array root />
                        </>
                    )}
                </Await>
                <Property id="c" name="items" value="c" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("x");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual([
            "before-a",
            "a",
            "after-a",
            "b",
            "slot",
            "c"
        ]);
    });

    it("honours a later sibling's before / after that targets a property inside an Await", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <Await fn={() => deferred.promise}>
                    {val => <Property id="a" name="items" value={val} array root />}
                </Await>
                <Property id="b" name="items" value="before-a" array root before="a" />
                <Property id="c" name="items" value="after-a" array root after="a" />
                <Property id="d" name="items" value="d" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("a");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["before-a", "a", "after-a", "d"]);
    });

    it("lets priority inside an Await decide placement", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties onChange={onChange}>
                <PropertyPriorityProvider priority={1}>
                    <Await fn={() => deferred.promise}>
                        {val => <Property name="items" value={val} array root />}
                    </Await>
                </PropertyPriorityProvider>
                <Property name="items" value="a" array root />
                <Property name="items" value="b" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("secondary");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b", "secondary"]);
    });

    it("places properties targeting another store through ConnectToProperties in that store's slot", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <AsyncProperties name="outer" onChange={onChange}>
                <Property name="items" value="a" array root />
                <Properties name="inner">
                    <ConnectToProperties name="outer">
                        <Await fn={() => deferred.promise}>
                            {val => <Property name="items" value={val} array root />}
                        </Await>
                    </ConnectToProperties>
                </Properties>
                <Property name="items" value="c" array root />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b", "c"]);
    });

    it("leaves nothing behind when an Await unmounts, and siblings keep their order", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();
        let hide: () => void = () => undefined;

        const Toggle = () => {
            const [visible, setVisible] = useState(true);
            hide = () => setVisible(false);
            return (
                <>
                    <Property name="items" value="a" array root />
                    {visible ? (
                        <Await fn={() => deferred.promise}>
                            {val => <Property name="items" value={val} array root />}
                        </Await>
                    ) : null}
                    <Property name="items" value="c" array root />
                </>
            );
        };

        render(
            <AsyncProperties onChange={onChange}>
                <Toggle />
            </AsyncProperties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();
        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b", "c"]);

        await act(async () => hide());
        await flushAsync();

        const last = getLastCall(onChange) as PropertyType[];
        expect(values(last, "items")).toEqual(["a", "c"]);
        expect(last.map(p => p.value)).toEqual(["a", "c"]);
    });

    it("leaves nothing behind when an Await unmounts before its promise settles", async () => {
        const onChange = vi.fn();
        const pending = createDeferred<string>();
        let hide: () => void = () => undefined;

        const Toggle = () => {
            const [visible, setVisible] = useState(true);
            hide = () => setVisible(false);
            return (
                <>
                    <Property name="items" value="a" array root />
                    {visible ? (
                        <Await fn={() => pending.promise}>
                            {val => <Property name="items" value={val} array root />}
                        </Await>
                    ) : null}
                    <Property name="items" value="c" array root />
                </>
            );
        };

        render(
            <AsyncProperties onChange={onChange}>
                <Toggle />
            </AsyncProperties>
        );

        await flush();
        await act(async () => hide());
        await flushAsync();

        const last = getLastCall(onChange) as PropertyType[];
        expect(last.map(p => p.value)).toEqual(["a", "c"]);
    });

    it("keeps its place inside a plain Properties store, without AsyncProperties", async () => {
        const onChange = vi.fn();
        const deferred = createDeferred<string>();

        render(
            <Properties onChange={onChange}>
                <Property name="items" value="a" array root />
                <Await fn={() => deferred.promise}>
                    {val => <Property name="items" value={val} array root />}
                </Await>
                <Property name="items" value="c" array root />
            </Properties>
        );

        await flush();
        deferred.resolve("b");
        await flushAsync();

        expect(values(getLastCall(onChange), "items")).toEqual(["a", "b", "c"]);
    });
});

describe("PropertyStore slots", () => {
    const property = (id: string): PropertyType => ({ id, name: id, parent: "" });

    it("releases a slot reserved with a priority and released before the queue is processed", () => {
        const store = new PropertyStore();
        let properties: PropertyType[] = [];
        store.subscribe(next => {
            properties = next;
        });

        store.reserveSlot("$slot:1", { priority: 1 });
        store.releaseSlot("$slot:1");
        store.notify();

        // Both outrank the slot, so a leaked slot would stay ahead of "a" and pull "b" in front of it.
        store.addProperty(property("a"), { priority: 2 });
        store.notify();

        store.addProperty(property("b"), { priority: 2, slot: "$slot:1" });
        store.notify();

        expect(properties.map(p => p.id)).toEqual(["a", "b"]);
    });
});
