import { defineConfig } from "vite";

export default defineConfig({
  // Относительные пути к ассетам: сборку можно положить в любой подкаталог
  // сайта (например, /games/wild_worest/), а не только в корень домена.
  base: "./",
  server: { port: 5173 },
  build: { outDir: "dist" }
});
