import { type } from "arktype";

/** Body of `GET /api/health` when the API and its database answer (200). */
export const healthStatusSchema = type({ "+": "delete", database: "'ok'", status: "'ok'" });

export type HealthStatus = typeof healthStatusSchema.infer;

/** Body of `GET /api/health` when the database is unreachable (503). */
export const healthUnavailableResponseSchema = type({ "+": "delete", database: "'down'", status: "'error'" });

export type HealthUnavailableResponse = typeof healthUnavailableResponseSchema.infer;
