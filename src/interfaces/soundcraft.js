#!/usr/bin/env node
import { iniciarCli } from "./cli-leitura.js";

await iniciarCli(process.argv.slice(2), { nomePublico: true });
