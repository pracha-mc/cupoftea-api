import Fastify from "fastify";
import postgresPlugin from "./plugins/postgres";
import jwtPlugin from "./plugins/jwt";
import dotenv from "dotenv";
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUI from "@fastify/swagger-ui";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";

import authRoutes from "./routes/auth.route";
import userRoutes from "./routes/users.route";
import appConfigRoutes from "./routes/appconfig.route";
import profileRoutes from "./routes/profile.route";


// Determine environment mode
export const env: "development" | "production" =
  process.env.NODE_ENV === "production" ? "production" : "development";

dotenv.config({
  path: env === "production" ? ".env.production" : ".env.development",
});

const isDev = env === "development";

export async function buildApp() {
  // const fastify = Fastify({ logger: true });
  const fastify = Fastify({
    logger: isDev
      ? {
          level: "info",
          transport: {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "HH:MM:ss",
              ignore: "pid,hostname",
            },
          },
        }
      : {
          level: "info", // production: machine-readable JSON
        },
  });

  fastify.register(cors, {
    origin: "http://localhost:5173", // URL ของ Vite dev server
    credentials: true, // ถ้าใช้ cookie / session
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  });
  
  fastify.register(cookie); 

  // 🔥 Register Swagger BEFORE routes
  await fastify.register(fastifySwagger, {
    // swagger: {
    //   info: {
    //     title: "Pass2xToken API",
    //     description: "Fastify API with Swagger",
    //     version: "1.0.0",
    //   },
    //   consumes: ["application/json"],
    //   produces: ["application/json"],
    //   components: {
    //     securitySchemes: {
    //       bearerAuth: {
    //         type: "http",
    //         scheme: "bearer",
    //         bearerFormat: "JWT",
    //       },
    //     },
    //   },
    //   security: [{ bearerAuth: [] }],
    // }, //swagger

    openapi: {
      openapi: "3.0.3",
      info: {
        title: "Pass2xToken API",
        description: "Fastify API with Swagger",
        version: "1.0.0",
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  });

  await fastify.register(fastifySwaggerUI, {
    routePrefix: "/docs",
    uiConfig: { docExpansion: "full" },
    staticCSP: true,
  });

  // Plugins
  await fastify.register(postgresPlugin);
  await fastify.register(jwtPlugin);

  // Routes
  await fastify.register(authRoutes, { prefix: "/api" });
  await fastify.register(userRoutes, { prefix: "/api" });
  await fastify.register(appConfigRoutes, { prefix: "/api" });
  await fastify.register(profileRoutes, { prefix: "/api" });

  return fastify;
}
