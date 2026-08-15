import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";

export function registerErrorHandler(fastify: FastifyInstance) {
  fastify.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({ error: { code: error.code, message: error.message } });
    }

    if (error instanceof ZodError) {
      return reply.status(422).send({
        error: { code: "VALIDATION_ERROR", message: "Invalid request", issues: error.issues },
      });
    }

    // Errors Fastify itself throws (bad JSON body, unsupported content-type,
    // payload too large, etc.) already carry the correct 4xx statusCode —
    // respect it instead of masking every framework-level error as a 500.
    const frameworkError = error as { statusCode?: unknown; code?: unknown; message?: unknown };
    if (typeof frameworkError.statusCode === "number" && frameworkError.statusCode >= 400 && frameworkError.statusCode < 500) {
      return reply.status(frameworkError.statusCode).send({
        error: {
          code: typeof frameworkError.code === "string" ? frameworkError.code : "BAD_REQUEST",
          message: typeof frameworkError.message === "string" ? frameworkError.message : "Bad request",
        },
      });
    }

    request.log.error(error);
    return reply.status(500).send({ error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
  });
}
