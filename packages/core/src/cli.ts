#!/usr/bin/env bun
import { health } from "./health";
import { startServer } from "./server";

const args = process.argv.slice(2);
const cmd = args[0] ?? "help";

async function main() {
  switch (cmd) {
    case "version":
      console.log(JSON.stringify(health()));
      break;
    case "serve":
      startServer(Number(args[1] ?? process.env.PORT ?? 4173));
      break;
    default:
      console.log("Pythonia CLI — commands: version | serve [port]");
  }
}
main();
