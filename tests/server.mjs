import next from "next";
import http from "node:http";
const app = next({ dev: false, hostname: "localhost", port: 3000 });
await app.prepare();
http.createServer(app.getRequestHandler()).listen(3000, "127.0.0.1");
