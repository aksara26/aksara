export async function klikMenu(page, label, selector) {
  const menu = page.locator(".menu").filter({
    has: page.locator("summary", { hasText: label }),
  });
  if ((await menu.getAttribute("open")) === null) {
    await menu.locator("summary").click();
  }
  await page.locator(selector).click();
}

export async function pilihMenu(page, label, selector, value) {
  const menu = page.locator(".menu").filter({
    has: page.locator("summary", { hasText: label }),
  });
  if ((await menu.getAttribute("open")) === null) {
    await menu.locator("summary").click();
  }
  await page.selectOption(selector, value);
}
