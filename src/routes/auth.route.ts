import { FastifyInstance } from "fastify";
import bcrypt from "bcrypt";
import { env } from "../app";

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post(
    "/auth/login",
    {
      schema: {
        description: "User login",
        tags: ["Authentication"],
        body: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string" },
            password: { type: "string" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              token: { type: "string" },
              message: { type: "string" },
              user: {
                id: { type: "string" },
                username: { type: "string" },
              },
            },
          },
          401: {
            type: "object",
            properties: {
              error: { type: "string" },
            },
          },
        },
      },
    },
    async (request: any, reply) => {
      const { username, password } = request.body;

      const { rows } = await fastify.pg.query(
        "SELECT * FROM cozy_users WHERE usrname = $1",
        [username]
      );

      const user = rows[0];
      if (!user)
        return reply.status(401).send({ error: "Invalid credentials" });

      const valid = await bcrypt.compare(password, user.usrkey);
      if (!valid)
        return reply.status(401).send({ error: "Invalid credentials" });

      const token = fastify.jwt.sign({ username: user.usrname, id: user.idt });
      // return { token };

      reply
        .setCookie("pass2xtoken", token, {
          httpOnly: env === "development" ? false : true, // dev ใช้ false, production ต้อง true
          secure: env === "development" ? false : true, // dev ใช้ false, production ต้อง true
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24, // 1 วัน
        })
        .send({
          token,
          message: "Login successful",
          user: {
            id: user.idt,
            username: user.usrname,
          },
        });

      // return { token };
    }
  );

  fastify.post(
    "/auth/logout",
    { schema: { tags: ["Authentication"] } },
    async (request, reply) => {
      // ลบ cookie
      reply
        .clearCookie("pass2xtoken", { path: "/" }) // path ต้องตรงกับตอน set
        .status(200)
        .send({ message: "Logged out successfully" });
    }
  );
}
