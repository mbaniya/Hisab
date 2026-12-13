import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { localAuth } from "./auth.mjs";
import { database } from "./database.mjs";
import { address, handler } from "./http.mjs";

mkdirSync(".hisab", { recursive: true, mode: 0o700 });
const db = database(".hisab/shop.sqlite"),
  auth = localAuth();
createServer(handler(db, auth)).listen(4317, "127.0.0.1", () =>
  console.log("Hisab is ready at http://" + address),
);
