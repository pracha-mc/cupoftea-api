import { FastifyInstance } from "fastify";
import bcrypt from "bcrypt";

export default async function userRoutes(fastify: FastifyInstance) {
  // -------------------------
  // GET /users (protected)
  // -------------------------
  fastify.get(
    "/appmenu",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Get all users (protected)",
        tags: ["appconfig"],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                app: { type: "string" },
                menu_group: { type: "string" },
                menu_code: { type: "string" },
                menu_name: { type: "string" },
                menu_desc: { type: "string" },
                need_permission: { type: "boolean" },
                seqno: { type: "number" },
                cdate: { type: "string", format: "date-time" },
                cby: { type: "string" },
                udate: { type: "string", format: "date-time" },
                uby: { type: "string" },
                sysnote: { type: "string" },
                path: { type: "string" }
              },
            },
          },
        },
      },
    },
    async () => {
      const { rows } = await fastify.pg.query(
        `SELECT idt, app, menu_group, menu_code, menu_name, menu_desc, need_permission, seqno, cdate, cby, udate, uby, sysnote, path
         FROM public.cozy_app_menu
         Order BY  seqno
        ` );
      return rows;
    }
  );
 
}
