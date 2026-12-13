import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { io } from "socket.io-client";
import ts from "typescript";

const requireServer = createRequire(new URL("../../server/package.json", import.meta.url));
const { Server } = requireServer("socket.io");
const source = readFileSync(new URL("../src/network/nativeSocketOptions.ts", import.meta.url), "utf8");
const { createNativeSocketOptions } = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText).toString("base64")}`);

for (const transport of ["polling", "websocket"]) {
  test(`native connection works and acknowledges actions when the server only permits ${transport}`, async () => {
    const http = createServer();
    const server = new Server(http, { transports: [transport], allowUpgrades: false });
    server.on("connection", socket => socket.on("probe", acknowledge => acknowledge({ ok: true, transport: socket.conn.transport.name })));
    await new Promise((resolve, reject) => { http.once("error", reject); http.listen(0, "127.0.0.1", resolve); });
    const client = io(`http://127.0.0.1:${http.address().port}`, { ...createNativeSocketOptions(), reconnection: false, timeout: 2_000 });
    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Native transport fallback did not connect")), 4_000);
        client.once("connect", () => { clearTimeout(timeout); resolve(); });
        client.once("connect_error", error => { clearTimeout(timeout); reject(error); });
        client.connect();
      });
      const response = await new Promise((resolve, reject) => client.timeout(2_000).emit("probe", (error, value) => error ? reject(error) : resolve(value)));
      assert.deepEqual(response, { ok: true, transport });
      assert.equal(client.io.engine.transport.name, transport);
    } finally {
      client.disconnect();
      await new Promise(resolve => server.close(resolve));
      if (http.listening) await new Promise(resolve => http.close(resolve));
    }
  });
}
