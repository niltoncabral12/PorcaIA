// Este servidor Express é opcional - apenas para deploy em produção com API routes.
// Para desenvolvimento, use: npm run dev (inicia o Vite diretamente)
// Para instalar dependências do servidor: npm install express @vercel/blob @types/express

// import express from "express";
// import { createServer as createViteServer } from "vite";
// import { put } from "@vercel/blob";
// import path from "path";
// import { fileURLToPath } from "url";

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// async function startServer() {
//   const app = express();
//   const PORT = 3000;
//   app.use(express.json());
//   
//   // ...routes...
//   
//   app.listen(PORT, "0.0.0.0", () => {
//     console.log(`Server running on http://localhost:${PORT}`);
//   });
// }

// startServer();

console.log("Para desenvolvimento, execute: npm run dev");
