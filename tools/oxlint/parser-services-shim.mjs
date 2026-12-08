// @ts-check

/**
 * Wraps an ESLint plugin so its rules can run as oxlint JS plugins.
 *
 * Rules built on `@typescript-eslint/utils` call `getParserServices()`, which throws when the AST does not come from
 * `@typescript-eslint/parser`. oxlint does not provide parser services, so this shim exposes empty node maps and no
 * TypeScript program. Rules that only need syntax (e.g. `naming-convention` without the `types` option) then work;
 * rules that need a TypeScript program still throw and must not be enabled.
 */

/**
 * @param {{ emitDecoratorMetadata: boolean }} options
 * @returns {Readonly<Record<string, unknown>>}
 */
function createParserServices(options) {
    return Object.freeze({
        emitDecoratorMetadata: options.emitDecoratorMetadata,
        esTreeNodeToTSNodeMap: new WeakMap(),
        experimentalDecorators: options.emitDecoratorMetadata,
        isolatedDeclarations: false,
        program: null,
        tsNodeToESTreeNodeMap: new WeakMap()
    });
}

/**
 * @param {object} target
 * @param {Record<PropertyKey, unknown>} overrides
 * @returns {object}
 */
function overlay(target, overrides) {
    // An empty proxy target avoids the invariants of read-only properties on the real object.
    return new Proxy(
        {},
        {
            get(_, property) {
                if (Object.hasOwn(overrides, property)) {
                    return overrides[property];
                }

                const value = Reflect.get(target, property, target);
                return typeof value === "function" ? value.bind(target) : value;
            },
            has(_, property) {
                return Object.hasOwn(overrides, property) || Reflect.has(target, property);
            }
        }
    );
}

/**
 * @param {{ meta?: object, rules: Record<string, { create: (context: object) => object }> }} plugin
 * @param {string} name
 * @param {{ emitDecoratorMetadata: boolean }} [options] `emitDecoratorMetadata: true` mirrors a tsconfig with
 *     `experimentalDecorators` and `emitDecoratorMetadata`, so rules such as `consistent-type-imports` leave alone the
 *     imports that decorator metadata needs at runtime (NestJS dependency injection).
 * @returns {object}
 */
export function withParserServicesShim(plugin, name, options = { emitDecoratorMetadata: false }) {
    const parserServices = createParserServices(options);
    /** @type {Record<string, object>} */
    const rules = {};
    for (const [ruleName, rule] of Object.entries(plugin.rules)) {
        rules[ruleName] = {
            ...rule,
            create(/** @type {{ sourceCode: object }} */ context) {
                const sourceCode = overlay(context.sourceCode, { parserServices });
                return rule.create(overlay(context, { sourceCode }));
            }
        };
    }

    return { meta: { ...plugin.meta, name }, rules };
}
