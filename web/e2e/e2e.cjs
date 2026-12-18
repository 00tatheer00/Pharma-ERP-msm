/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright");
const S = process.env.S, BASE = "http://localhost:3000";
const results = []; const problems = [];
const ok = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const plus = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push("console: " + m.text().slice(0, 200)); });
  page.on("dialog", (d) => d.accept());

  const login = async (email) => {
    await page.goto(BASE + "/login");
    await page.fill("#email", email); await page.fill("#password", "pass1234");
    await Promise.all([page.waitForURL("**/dashboard"), page.click("button[type=submit]")]);
  };
  const body = () => page.textContent("main");

  // Wrong password
  await page.goto(BASE + "/login");
  await page.fill("#email", "admin@test.pk"); await page.fill("#password", "nope");
  await page.click("button[type=submit]"); await page.waitForURL("**/login?error=*");
  ok("wrong password shows error", (await page.textContent("body")).includes("Wrong email or password"));

  await login("admin@test.pk");
  ok("admin dashboard", (await body()).includes("Expiry alerts"));
  await page.screenshot({ path: S + "/shots/dashboard.png", fullPage: true });

  await page.goto(BASE + "/categories");
  await page.fill("input[name=name]", "Antibiotic"); await page.click("text=Add");
  await page.waitForURL("**/categories?msg=*");
  ok("add category", (await body()).includes("Antibiotic"));

  await page.goto(BASE + "/suppliers");
  await page.fill("input[name=name]", "Getz Pharma"); await page.fill("input[name=phone]", "021-111");
  await page.click("button:has-text(\"Add supplier\")"); await page.waitForURL("**/suppliers?msg=*");
  ok("add supplier", (await body()).includes("Getz Pharma"));

  await page.goto(BASE + "/medicines/new");
  await page.fill("input[name=name]", "Augmentin"); await page.fill("input[name=generic_name]", "Co-amoxiclav");
  await page.fill("input[name=strength]", "625 mg"); await page.fill("input[name=dosage_form]", "Tablet");
  await page.selectOption("select[name=category_id]", { label: "Antibiotic" });
  await page.click("button:has-text(\"Add medicine\")"); await page.waitForURL(/\/medicines\/\d+\?msg=/);
  const medUrl = page.url().split("?")[0];
  ok("add medicine", (await body()).includes("Medicine added"));

  const addBatch = async (no, exp, qty, price) => {
    await page.fill("#batch-form input[name=batch_no]", no);
    await page.fill("#batch-form input[name=expiry_date]", exp);
    await page.fill("#batch-form input[name=quantity]", String(qty));
    await page.fill("#batch-form input[name=sale_price]", String(price));
    await page.selectOption("#batch-form select[name=supplier_id]", { label: "Getz Pharma" });
    await page.click("#batch-form button[type=submit]"); await page.waitForSelector(`text=Batch ${no} saved.`);
  };
  await addBatch("A1", plus(20), 30, 50);
  await addBatch("A2", plus(400), 40, 55);
  ok("add two batches", (await body()).includes("70 packs in 2 batches"));

  // invalid batch: mfg after expiry
  await page.fill("#batch-form input[name=batch_no]", "BAD");
  await page.fill("#batch-form input[name=mfg_date]", plus(10));
  await page.fill("#batch-form input[name=expiry_date]", plus(5));
  await page.fill("#batch-form input[name=quantity]", "1"); await page.fill("#batch-form input[name=sale_price]", "1");
  await page.click("#batch-form button[type=submit]"); await page.waitForSelector("text=Manufacturing date must be before");
  ok("rejects mfg after expiry", (await body()).includes("Manufacturing date must be before"));

  await page.goto(BASE + "/purchases/new");
  await page.locator("main select:visible").first().selectOption({ label: "Getz Pharma" });
  await page.locator("main input:visible").first().fill("GZ-77");
  const row = page.locator("main tbody tr").first();
  await row.locator("select").selectOption({ label: "Panadol 500 mg" });
  const inputs = row.locator("input");
  await inputs.nth(0).fill("P2"); await inputs.nth(2).fill(plus(700));
  await inputs.nth(3).fill("50"); await inputs.nth(4).fill("2"); await inputs.nth(5).fill("3");
  await Promise.all([page.waitForURL("**/purchases?msg=*"), page.click("button:has-text(\"Save purchase\")")]);
  ok("purchase saved", (await body()).includes("GZ-77"));

  await page.goto(BASE + "/pos");
  await page.fill("input[placeholder^='Search medicine']", "augmentin");
  ok("POS lists earliest expiry batch first", (await page.locator("ul li").first().textContent()).includes("batch A1"));
  await page.press("input[placeholder^='Search medicine']", "Enter");
  await page.fill("main tbody input[type=number]", "2");
  await page.fill("input[placeholder^='Search medicine']", "panadol"); await page.press("input[placeholder^='Search medicine']", "Enter");
  await page.locator("label:has-text('Name') + input").fill("Bilal");
  await page.locator("label:has-text('Doctor') + input").fill("Dr Aslam");
  await page.screenshot({ path: S + "/shots/pos.png", fullPage: true });
  await Promise.all([page.waitForURL(/\/sales\/\d+/), page.click("button:has-text(\"Complete sale\")")]);
  const inv = await body();
  ok("sale creates invoice", inv.includes("Bilal") && inv.includes("Augmentin"), inv.match(/Total\s*Rs\.\s*[\d,.]+/)?.[0] ?? "");
  ok("invoice total = 2x50 + 1x3 = 103", inv.includes("Rs. 103.00"));
  await page.screenshot({ path: S + "/shots/invoice.png", fullPage: true });

  await page.goto(BASE + medUrl.replace(BASE, ""));
  ok("stock reduced after sale (A1 28)", (await body()).includes("68 packs"));

  await page.goto(BASE + "/sales");
  ok("sales history lists bill", (await body()).includes("Bilal"));

  await page.goto(BASE + "/expiry");
  const ex = await body();
  ok("expiry page shows A1 within 30 days and OLD expired", ex.includes("A1") && ex.includes("OLD") && ex.includes("Expired"));
  await page.screenshot({ path: S + "/shots/expiry.png", fullPage: true });

  await page.goto(BASE + "/prescriptions");
  ok("prescription recorded", (await body()).includes("Dr Aslam"));

  for (const t of ["stock", "reorder", "expiry", "sales"]) {
    await page.goto(BASE + "/reports?type=" + t);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }).catch(() => null), page.click("text=Download PDF")]);
    ok(`report ${t} + PDF`, !!dl, dl ? dl.suggestedFilename() : "no download");
  }

  await page.goto(BASE + "/users");
  ok("users page lists 3 users", (await page.locator("form select[name=role]").count()) === 3);
  await page.goto(BASE + "/logs");
  const logs = await body();
  ok("activity log has sale and purchase", logs.includes("sale.create") && logs.includes("purchase.create") && logs.includes("medicine.create"));

  await page.goto(BASE + "/scan");
  await page.click("text=Read expiry date");
  await page.setInputFiles("input[type=file]", S + "/pack2.png");
  await page.click("text=Read dates");
  await page.waitForSelector("text=Save these dates", { timeout: 30000 }).catch(() => {});
  const expVal = await page.locator("input[type=date]").nth(1).inputValue().catch(() => "");
  ok("OCR reads expiry from photo", expVal === "2027-12-31", `got ${expVal}`);
  await page.screenshot({ path: S + "/shots/scan-ocr.png", fullPage: true });
  await page.click("text=Count packs on a shelf");
  await page.setInputFiles("input[type=file]", S + "/pack2.png");
  await page.click("text=Scan shelf");
  await page.waitForSelector("text=No model at", { timeout: 20000 }).catch(() => {});
  ok("shelf scan without model explains it", (await body()).includes("No model at"));

  await page.goto(BASE + "/setup");
  const setup = await body();
  ok("setup page all green", !setup.includes("✗"));

  // Cashier
  await page.click("text=Sign out").catch(() => {});
  await page.goto(BASE + "/login");
  await ctx.clearCookies();
  await login("cashier@test.pk");
  const nav = await page.textContent("aside");
  ok("cashier menu hides Purchases, Users, Reports", !nav.includes("Purchases") && !nav.includes("Users") && !nav.includes("Reports"));
  await page.goto(BASE + "/purchases");
  ok("cashier blocked from /purchases", page.url().includes("/dashboard") && (await body()).includes("do not have access"));
  await page.goto(BASE + "/medicines/new");
  ok("cashier blocked from adding medicine", page.url().includes("/dashboard"));
  await page.goto(BASE + medUrl.replace(BASE, ""));
  ok("cashier sees medicine read-only", (await page.locator("#batch-form").count()) === 0);

  await browser.close();
  console.log(results.join("\n"));
  console.log("\nProblems:", problems.length ? "\n" + [...new Set(problems)].join("\n") : "none");
})().catch((e) => { console.log(results.join("\n")); console.error("CRASH", e.message); process.exit(1); });
