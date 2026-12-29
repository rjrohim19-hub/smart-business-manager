import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1].trim())
  .filter(Boolean);

if (!scripts.length) throw new Error("No inline scripts found in SaaS workspace HTML.");

for (let index = 0; index < scripts.length; index += 1) {
  new vm.Script(scripts[index], { filename: "saas-inline-" + (index + 1) + ".js" });
}

console.log("Validated " + scripts.length + " inline SaaS script(s).");
