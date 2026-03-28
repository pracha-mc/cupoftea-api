import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";

// ---- Types ----
interface ProfileBody {
  pname?: string;
  fname?: string;
  lname?: string;
  email?: string;
  bioprofile?: string;
  sysnote?: string;
}

interface AvatarBody {
  picture: string;
}

// ---- Reusable Swagger schema for profile object ----
const profileResponseSchema = {
  type: "object",
  properties: {
    idt: { type: "string" },
    idt_usr: { type: "string" },
    pname: { type: "string", nullable: true },
    fname: { type: "string", nullable: true },
    lname: { type: "string", nullable: true },
    email: { type: "string", nullable: true },
    picture: { type: "string", nullable: true },
    bioprofile: { type: "string", nullable: true },
    cdate: { type: "string", nullable: true },
    udate: { type: "string", nullable: true },
  },
};

// ---- Plugin ----
export default async function profileRoutes(fastify: FastifyInstance) {

  // ------------------------------------------------------------------
  // GET /profile
  // ------------------------------------------------------------------
  fastify.get(
    "/profile",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Get current user profile",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: profileResponseSchema,
            },
          },
          404: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply: FastifyReply) => {
      const idt_usr = request.user.id;

      const { rows } = await fastify.pg.query(
        `SELECT idt, idt_usr, pname, fname, lname, email, picture, bioprofile, cdate, udate
         FROM public.cozy_users_info
         WHERE idt_usr = $1
         LIMIT 1`,
        [idt_usr]
      );

      if (rows.length === 0) {
        return reply.status(404).send({ success: false, message: "ไม่พบข้อมูล profile" });
      }

      return { success: true, data: rows[0] };
    }
  );

  // ------------------------------------------------------------------
  // POST /profile
  // ------------------------------------------------------------------
  fastify.post(
    "/profile",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Create profile for the first time",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          properties: {
            pname: { type: "string" },
            fname: { type: "string" },
            lname: { type: "string" },
            email: { type: "string", format: "email" },
            bioprofile: { type: "string" },
            sysnote: { type: "string" },
          },
        },
        response: {
          201: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: profileResponseSchema,
            },
          },
          409: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply: FastifyReply) => {
      const idt_usr = request.user.id;
      const { pname, fname, lname, email, bioprofile, sysnote }: ProfileBody = request.body;

      // ตรวจว่ามีอยู่แล้วหรือเปล่า
      const existing = await fastify.pg.query(
        `SELECT idt FROM public.cozy_users_info WHERE idt_usr = $1`,
        [idt_usr]
      );
      if (existing.rows.length > 0) {
        return reply.status(409).send({
          success: false,
          message: "มี profile อยู่แล้ว กรุณาใช้ PUT เพื่ออัปเดต",
        });
      }

      const { rows } = await fastify.pg.query(
        `INSERT INTO public.cozy_users_info
           (idt_usr, pname, fname, lname, email, bioprofile, sysnote, cby, cdate)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         RETURNING idt, idt_usr, pname, fname, lname, email, bioprofile, cdate`,
        [idt_usr, pname ?? null, fname ?? null, lname ?? null, email ?? null, bioprofile ?? null, sysnote ?? null, idt_usr]
      );

      return reply.status(201).send({ success: true, data: rows[0] });
    }
  );

  // ------------------------------------------------------------------
  // PUT /profile
  // ------------------------------------------------------------------
  fastify.put(
    "/profile",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Update current user profile",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          properties: {
            pname: { type: "string" },
            fname: { type: "string" },
            lname: { type: "string" },
            email: { type: "string", format: "email" },
            bioprofile: { type: "string" },
            sysnote: { type: "string" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: profileResponseSchema,
            },
          },
          400: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
          },
          404: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply: FastifyReply) => {
      const idt_usr = request.user.id;
      const { pname, fname, lname, email, bioprofile, sysnote }: ProfileBody = request.body;

      // Build dynamic SET clause เฉพาะ field ที่ส่งมา
      const fields: string[] = [];
      const values: any[] = [];
      let paramIdx = 1;

      const addField = (col: string, val: any) => {
        if (val !== undefined) {
          fields.push(`${col} = $${paramIdx++}`);
          values.push(val);
        }
      };

      addField("pname", pname);
      addField("fname", fname);
      addField("lname", lname);
      addField("email", email);
      addField("bioprofile", bioprofile);
      addField("sysnote", sysnote);
      addField("uby", idt_usr);
      addField("udate", new Date());

      if (fields.length === 0) {
        return reply.status(400).send({ success: false, message: "ไม่มีข้อมูลที่ต้องการอัปเดต" });
      }

      values.push(idt_usr);

      const { rows } = await fastify.pg.query(
        `UPDATE public.cozy_users_info
         SET ${fields.join(", ")}
         WHERE idt_usr = $${paramIdx}
         RETURNING idt, idt_usr, pname, fname, lname, email, bioprofile, picture, udate`,
        values
      );

      if (rows.length === 0) {
        return reply.status(404).send({
          success: false,
          message: "ไม่พบ profile กรุณาสร้างก่อนด้วย POST /profile",
        });
      }

      return { success: true, data: rows[0] };
    }
  );

  // ------------------------------------------------------------------
  // PATCH /profile/avatar
  // ------------------------------------------------------------------
  fastify.patch(
    "/profile/avatar",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Update profile picture",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["picture"],
          properties: {
            picture: { type: "string", minLength: 1 },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: {
                type: "object",
                properties: {
                  idt: { type: "string" },
                  idt_usr: { type: "string" },
                  picture: { type: "string" },
                  udate: { type: "string" },
                },
              },
            },
          },
          404: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply: FastifyReply) => {
      const idt_usr = request.user.id;
      const { picture }: AvatarBody = request.body;

      const { rows } = await fastify.pg.query(
        `UPDATE public.cozy_users_info
         SET picture = $1, uby = $2, udate = NOW()
         WHERE idt_usr = $3
         RETURNING idt, idt_usr, picture, udate`,
        [picture, idt_usr, idt_usr]
      );

      if (rows.length === 0) {
        return reply.status(404).send({ success: false, message: "ไม่พบ profile" });
      }

      return { success: true, data: rows[0] };
    }
  );
}