import { expect, test } from "@playwright/test";

const sampleBeanPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAIAAABd+SbeAAAAyklEQVR4nO3QMQ0AIADAMEAVYvCDbVSwqzWwZPOePfhvBQ2M7hgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNGj8QBvOQG7NFrU0QAAAABJRU5ErkJggg==",
  "base64",
);

test("画像アップロード後に欠点豆ハイライトと検出一覧を表示する", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("画像ファイル").setInputFiles({
    name: "bean.png",
    mimeType: "image/png",
    buffer: sampleBeanPng,
  });
  await page.getByRole("button", { name: "画像を判定" }).click();

  await expect(page.getByRole("heading", { name: "画像結果" })).toBeVisible();
  await expect(page.locator(".defect-focus")).toContainText("欠点豆");
  await expect(page.locator(".defect-item").first()).toBeVisible();
  await expect(page.locator(".inspection-item").first()).toBeVisible();
});
