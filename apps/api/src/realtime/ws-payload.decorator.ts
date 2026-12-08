import { createParamDecorator } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";

/**
 * The raw payload of a socket.io message. Use it instead of `@MessageBody()`: the global `ArkValidationPipe` also
 * runs on gateway parameters and refuses a `@MessageBody()` not typed with an HTTP DTO, while a custom decorator
 * passes through. The handler validates the payload with its contracts schema.
 */
export const WsPayload = createParamDecorator((_data: unknown, context: ExecutionContext): unknown =>
    context.switchToWs().getData()
);
