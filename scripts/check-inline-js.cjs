const fs = require("fs");
const files = ["index.html", "manager/index.html", "store/index.html", "store/admin.html"];
let failed = false;
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((match, index) => {
    try { new Function(match[1]); }
    catch (error) { failed = true; console.error(file + " inline script " + (index + 1) + ": " + error.message); }
  });
  console.log(file + ": checked " + scripts.length + " inline script(s)");
}
if (failed) process.exit(1);
