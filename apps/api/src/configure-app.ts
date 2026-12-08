import type { INestApplication } from "@nestjs/common";

/** Settings shared by the server and the OpenAPI generator, so both see the same routes. */
export function configureApp(app: INestApplication): void {
    app.setGlobalPrefix("api");
}
