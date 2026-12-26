// Gallery screenshots against `npm start` on :3100.
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = process.argv[2] ?? "docs/screenshots";
const URL = "http://localhost:3100";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
page.on("pageerror", (e) => console.log("pageerror", e.message));
const shot = async (name, y = 0) => { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${name}` }); };
const absY = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

await page.goto(URL); await page.waitForTimeout(600); await shot("01-landing.png");
await page.goto(`${URL}/estimate`); await page.getByText("Save toward").waitFor(); await page.waitForTimeout(500);
await shot("02-estimate.png", 60);
await page.locator("figure svg rect[fill='transparent']").nth(8).hover();
await shot("03-distribution-chart.png", (await absY(page.getByRole("heading", { name: "Chance of spending more than each amount" }))) - 380);
await shot("04-people-like-you.png", (await absY(page.getByRole("heading", { name: /Who .people like you. are/ }))) - 520);
await shot("05-what-moves.png", (await absY(page.getByRole("heading", { name: "Which answers move your 9-in-10 amount" }))) - 90);
// household: this person + a 70-year-old on Medicare with diabetes
await page.getByRole("button", { name: "Add this person to the household" }).click();
await page.getByLabel("Age", { exact: true }).fill("70");
await page.getByLabel("Health coverage").selectOption("medicare");
await page.getByLabel("Diabetes").check();
await page.getByLabel("Sex").selectOption("m");
await page.getByRole("button", { name: "Show my estimate" }).click(); await page.waitForTimeout(800);
await page.getByRole("button", { name: "Add this person to the household" }).click(); await page.waitForTimeout(1000);
await shot("06-household.png", (await absY(page.getByRole("heading", { name: "Household" }))) - 260);
await page.goto(`${URL}/evaluation`); await page.waitForTimeout(500); await shot("07-evaluation.png", 150);
await shot("08-calibration-and-groups.png", (await absY(page.getByRole("heading", { name: "Calibration in 2023" }))) - 90);
await shot("09-limitations.png", (await absY(page.getByRole("heading", { name: "Limitations and risks" }))) - 90);
const m = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await m.goto(`${URL}/estimate`); await m.getByText("Save toward").waitFor(); await m.waitForTimeout(500);
await m.evaluate(() => window.scrollTo(0, document.querySelector("section[aria-live]").getBoundingClientRect().top + window.scrollY - 70)); await m.waitForTimeout(300);
await m.screenshot({ path: `${out}/10-mobile.png` });
await browser.close();
