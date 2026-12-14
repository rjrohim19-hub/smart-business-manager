const fs = require("fs");
const { spawnSync } = require("child_process");
const files = ["index.html", "manager/index.html", "store/index.html", "store/admin.html"];
let failed = false;
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((match, index) => {
    const isModule = /\btype=["']module["']/i.test(match[0]);
    const args = isModule ? ["--input-type=module", "--check"] : ["--check"];
    const result = spawnSync(process.execPath, args, { input: match[1], encoding: "utf8" });
    if (result.status !== 0) {
      failed = true;
      console.error(file + " inline script " + (index + 1) + ":\n" + (result.stderr || result.stdout));
    }
  });
  console.log(file + ": checked " + scripts.length + " inline script(s)");
}
if (failed) process.exit(1);
