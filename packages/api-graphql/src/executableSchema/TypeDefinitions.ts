import { mergeTypeDefs } from "@graphql-tools/merge";
import { Kind } from "graphql";
import { parse } from "graphql";
import type { DefinitionNode } from "graphql";
import type { DocumentNode } from "graphql";
import type { EnumValueDefinitionNode } from "graphql";
import type { FieldDefinitionNode } from "graphql";
import type { InputValueDefinitionNode } from "graphql";
import type { EnumTypeDefinitionNode } from "graphql";
import type { EnumTypeExtensionNode } from "graphql";
import type { InputObjectTypeDefinitionNode } from "graphql";
import type { InputObjectTypeExtensionNode } from "graphql";
import type { ObjectTypeDefinitionNode } from "graphql";
import type { ObjectTypeExtensionNode } from "graphql";
import type { TypeDefs } from "~/types.js";

type JoinableNode =
    | ObjectTypeDefinitionNode
    | ObjectTypeExtensionNode
    | InputObjectTypeDefinitionNode
    | InputObjectTypeExtensionNode
    | EnumTypeDefinitionNode
    | EnumTypeExtensionNode;

type MemberNode = FieldDefinitionNode | InputValueDefinitionNode | EnumValueDefinitionNode;

interface DocumentOptions {
    noLocation: boolean;
}

/*
 * The type definitions of one schema, from any number of sources. They become the same document as with mergeTypeDefs
 * from graphql-tools, made faster. That one adds the parts of a type, like every `extend type Query`, one by one, and
 * copies all the earlier fields each time. Here the parts are joined at once.
 *
 * Only parts that don't affect each other are joined. The library still merges the rest: parts with the same field,
 * directives, interfaces, and every other kind of definition.
 */
export class TypeDefinitions {
    // The kind each part has once it's joined with the others.
    private static readonly JOINED_KINDS: Partial<Record<Kind, Kind>> = {
        [Kind.OBJECT_TYPE_DEFINITION]: Kind.OBJECT_TYPE_DEFINITION,
        [Kind.OBJECT_TYPE_EXTENSION]: Kind.OBJECT_TYPE_DEFINITION,
        [Kind.INPUT_OBJECT_TYPE_DEFINITION]: Kind.INPUT_OBJECT_TYPE_DEFINITION,
        [Kind.INPUT_OBJECT_TYPE_EXTENSION]: Kind.INPUT_OBJECT_TYPE_DEFINITION,
        [Kind.ENUM_TYPE_DEFINITION]: Kind.ENUM_TYPE_DEFINITION,
        [Kind.ENUM_TYPE_EXTENSION]: Kind.ENUM_TYPE_DEFINITION
    };

    private constructor(private readonly typeDefs: TypeDefs) {}

    static from(typeDefs: TypeDefs): TypeDefinitions {
        return new TypeDefinitions(typeDefs);
    }

    toDocument(options: DocumentOptions): DocumentNode {
        const documents = new Map<unknown, DocumentNode>();
        if (!TypeDefinitions.collectDocuments(this.typeDefs, options, documents)) {
            return mergeTypeDefs(this.typeDefs, options);
        }

        const partsByName = new Map<string, DefinitionNode[]>();
        // Definitions without a name, like `schema`, and the first part of every named one.
        const firstParts: DefinitionNode[] = [];

        for (const document of documents.values()) {
            for (const definition of document.definitions) {
                const name = TypeDefinitions.getName(definition);
                const parts = name === undefined ? undefined : partsByName.get(name);
                if (parts) {
                    parts.push(definition);
                    continue;
                }
                firstParts.push(definition);
                if (name !== undefined) {
                    partsByName.set(name, [definition]);
                }
            }
        }

        const definitions = firstParts.flatMap(definition => {
            const name = TypeDefinitions.getName(definition);
            const parts = name === undefined ? undefined : partsByName.get(name);
            if (!parts || parts.length === 1) {
                return [definition];
            }
            return TypeDefinitions.joinParts(parts) ?? parts;
        });

        return mergeTypeDefs({ kind: Kind.DOCUMENT, definitions }, options);
    }

    // Collects the parsed typeDefs. Returns false for a source only the library can read, like a schema or a function.
    private static collectDocuments(
        source: unknown,
        options: DocumentOptions,
        documents: Map<unknown, DocumentNode>
    ): boolean {
        if (!source || documents.has(source)) {
            return true;
        }
        if (Array.isArray(source)) {
            return source.every(item => {
                return TypeDefinitions.collectDocuments(item, options, documents);
            });
        }
        if (typeof source === "string") {
            documents.set(source, parse(source, options));
            return true;
        }
        if ((source as DocumentNode).kind === Kind.DOCUMENT) {
            documents.set(source, source as DocumentNode);
            return true;
        }
        return false;
    }

    // The parts of one type as a single definition, or null when the library has to merge them.
    private static joinParts(parts: DefinitionNode[]): DefinitionNode | null {
        const nodes = parts.filter(TypeDefinitions.isJoinable);
        const last = nodes[nodes.length - 1];
        if (!last || nodes.length !== parts.length) {
            return null;
        }

        const joinedKinds = TypeDefinitions.JOINED_KINDS;
        const joinedKind = joinedKinds[last.kind];
        const isEnum = joinedKind === Kind.ENUM_TYPE_DEFINITION;
        const isObject = joinedKind === Kind.OBJECT_TYPE_DEFINITION;
        const names = new Set<string>();

        for (const node of nodes) {
            const hasInterfaces = "interfaces" in node && node.interfaces?.length;
            if (joinedKinds[node.kind] !== joinedKind || node.directives?.length || hasInterfaces) {
                return null;
            }
            for (const member of TypeDefinitions.getMembers(node)) {
                if (names.has(member.name.value)) {
                    return null;
                }
                names.add(member.name.value);
            }
        }

        // The library puts the values of a later enum part first, and the fields of a later part last.
        const inOrder = isEnum ? nodes.toReversed() : nodes;
        const members = inOrder.flatMap(TypeDefinitions.getMembers);

        return {
            kind: nodes.find(node => node.kind === joinedKind)?.kind ?? last.kind,
            name: last.name,
            description: nodes.map(TypeDefinitions.getDescription).findLast(Boolean),
            loc: last.loc,
            directives: [],
            ...(isObject ? { interfaces: [] } : {}),
            ...(isEnum ? { values: members } : { fields: members })
        } as DefinitionNode;
    }

    private static isJoinable(this: void, node: DefinitionNode): node is JoinableNode {
        return node.kind in TypeDefinitions.JOINED_KINDS;
    }

    private static getName(definition: DefinitionNode): string | undefined {
        return "name" in definition ? definition.name?.value : undefined;
    }

    private static getMembers(this: void, node: JoinableNode): readonly MemberNode[] {
        if (node.kind === Kind.ENUM_TYPE_DEFINITION || node.kind === Kind.ENUM_TYPE_EXTENSION) {
            return node.values ?? [];
        }
        return node.fields ?? [];
    }

    // Extensions can't have a description.
    private static getDescription(this: void, node: JoinableNode) {
        return "description" in node ? node.description : undefined;
    }
}
