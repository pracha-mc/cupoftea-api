import { buildApp , env} from "./app";

const start = async () => {
  const fastify = await buildApp();

  const port = Number(process.env.PORT) || 3000;
  
  
  try {
    await fastify.listen({ port }); 
    
    console.log("************************************************");
    console.log(` 🚀 Server running at http://${process.env.HOST}:${port}`);
    console.log(` 📗 Swagger docs at http://${process.env.HOST}:${port}/docs`);
    console.log(` 🌍 Environment : ${env}`); 
    console.log("************************************************");
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
