import { FastifyInstance } from "fastify";
import bcrypt from "bcrypt";

export default async function userRoutes(fastify: FastifyInstance) {
  // -------------------------
  // GET /users (protected)
  // -------------------------
  fastify.get(
    "/users",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Get all users (protected)",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        // 1. เพิ่ม querystring เพื่อรับ parameter
        querystring: {
          type: "object",
          properties: {
            id: { type: "string", description: "Filter by user ID" },
          },
        },
        response: {
          200: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                username: { type: "string" },
              },
            },
          },
        },
      },
    },
    // async () => {
    //   const { rows } = await fastify.pg.query(
    //     "SELECT idt AS id, usrname AS username FROM cozy_users",
    //   );
    //   return rows;
    // },
    async (request: any) => {
      // 2. ดึงค่า id จาก query
      const { id } = request.query;
      
      let query = "SELECT idt AS id, usrname AS username FROM cozy_users";
      const params = [];

      // 3. ปรับ SQL ตามเงื่อนไข
      if (id) {
        query += " WHERE idt = $1";
        params.push(id);
      }

      const { rows } = await fastify.pg.query(query, params);
      return rows;
    }
  );

  // -------------------------
  // POST /users (create new user)
  // -------------------------
  fastify.post(
    "/users",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Create a new user",
        tags: ["Users"],
        body: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string" },
            password: { type: "string" },
          },
        },
        response: {
          201: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
              data: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  username: { type: "string" },
                },
              },
            },
            // properties: {
            //   id: { type: "string" },
            //   username: { type: "string" },
            // },
          },
          403: {
            type: "object",
            // properties: {
            //   error: { type: "string" },
            // },
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply) => {
      let result = await fastify.pg.query(
        "SELECT count(0) as found FROM cozy_permission WHERE permit = 'admin' and usrname = $1",
        [request.user?.username],
      );

      if (result.rows[0].found == 0) {
        // return reply.status(403).send({ error: "Forbidden: admin only" });
        return reply
          .status(403)
          .send({ status: "fail", msg: "Forbidden: admin only" });
      }
      // Check JWT username
      // if (request.user?.username !== "admin") {
      //   return reply.status(403).send({ error: "Forbidden: admin only" });
      // }

      const { username, password } = request.body;

      // Hash the password
      const hashed = await bcrypt.hash(password, 12);

      // Insert into DB
      const { rows } = await fastify.pg.query(
        "INSERT INTO cozy_users (usrname, usrkey) VALUES ($1, $2) RETURNING idt AS id, usrname AS username",
        [username, hashed],
      );
      console.log("hi");
      // return reply.status(201).send(rows[0]);
      return reply.status(201).send({
        status: "ok",
        msg: "User created successfully",
        data: rows[0],
      });
    },
  );

  // -------------------------
  // PUT /users/:id (update user)
  // -------------------------
  fastify.put(
    "/users/:id",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Update an existing user",
        tags: ["Users"],
        params: {
          type: "object",
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          properties: {
            username: { type: "string" },
            password: { type: "string" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
          403: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
          404: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply) => {
      // 1. Check Admin Permission (เหมือนโค้ดเดิมของคุณ)
      let permitCheck = await fastify.pg.query(
        "SELECT count(0) as found FROM cozy_permission WHERE permit = 'admin' and usrname = $1",
        [request.user?.username],
      );

      if (permitCheck.rows[0].found == 0) {
        return reply
          .status(403)
          .send({ status: "fail", msg: "Forbidden: admin only" });
      }

      const { id } = request.params;
      const { username, password } = request.body;

      let result; // ประกาศตัวแปรรับผลลัพธ์

      // 2. Logic การ Update และเก็บผลลัพธ์ลงตัวแปร result
      if (password) {
        const hashed = await bcrypt.hash(password, 12);
        result = await fastify.pg.query(
          "UPDATE cozy_users SET usrname = $1, usrkey = $2 WHERE idt = $3",
          [username, hashed, id],
        );
      } else {
        result = await fastify.pg.query(
          "UPDATE cozy_users SET usrname = $1 WHERE idt = $2",
          [username, id],
        );
      }

      // 3. --- เพิ่มตรงนี้! ---
      // เช็คว่ามีแถวถูก update หรือไม่
      if (result.rowCount === 0) {
        return reply.status(404).send({
          status: "fail",
          msg: "User not found",
        });
      }
      
      return reply.send({ status: "ok", msg: "User updated successfully" });
    },
  );

  // -------------------------
  // DELETE /users/:id (delete user)
  // -------------------------
  fastify.delete(
    "/users/:id",
    {
      preHandler: [(fastify as any).authenticate],
      schema: {
        description: "Delete a user",
        tags: ["Users"],
        params: {
          type: "object",
          properties: { id: { type: "string" } },
        },
        response: {
          200: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
          403: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
          404: {
            type: "object",
            properties: {
              status: { type: "string" },
              msg: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply) => {
      // 1. Check Admin Permission
      let permitCheck = await fastify.pg.query(
        "SELECT count(0) as found FROM cozy_permission WHERE permit = 'admin' and usrname = $1",
        [request.user?.username],
      );

      if (permitCheck.rows[0].found == 0) {
        return reply
          .status(403)
          .send({ status: "fail", msg: "Forbidden: admin only" });
      }

      const { id } = request.params;

      // 2. Delete from DB
      const result = await fastify.pg.query("DELETE FROM cozy_users WHERE idt = $1", [id]);

      // 3. --- เพิ่มตรงนี้! ---
      // เช็คว่ามีแถวถูก update หรือไม่
      if (result.rowCount === 0) {
        return reply.status(404).send({
          status: "fail",
          msg: "User not found",
        });
      }
      return reply.send({ status: "ok", msg: "User deleted successfully" });
    },
  );
}
