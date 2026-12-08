/** The writable data properties of a domain class: methods and getter-only (readonly) properties are left out. */
export type DomainProperties<T> = Pick<T, WritableKeys<T>>;

// Classic type-level equality check: the generic parameter is the point of the idiom.
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters
type IfEquals<X, Y, A, B> = (<G>() => G extends X ? 1 : 2) extends <G>() => G extends Y ? 1 : 2 ? A : B;

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

type WritableKeys<T> = {
    [P in keyof T]-?: T[P] extends (...args: never[]) => unknown
        ? never
        : IfEquals<Pick<T, P>, Mutable<Pick<T, P>>, P, never>;
}[keyof T];

/**
 * Builds a domain object from its properties, without running its constructor logic. Mappers use it so that every
 * property of the domain class must be given (the compiler checks the object literal).
 */
export function transformToDomain<T extends object>(domain: new () => T, properties: DomainProperties<T>): T {
    return Object.assign(new domain(), properties);
}
