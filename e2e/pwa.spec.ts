import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("install metadata and local raster icons are available", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = await response.json() as { name: string; display: string; start_url: string; icons: Array<{ src: string; sizes: string; type: string }> };
  expect(manifest.name).toContain("Words by Simran");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((item) => item.sizes === `${size}x${size}`);
    expect(icon?.type).toBe("image/png");
    const asset = await request.get(icon!.src);
    expect(asset.status()).toBe(200);
    expect(asset.headers()["content-type"]).toContain("image/png");
    const dimensions = await sharp(await asset.body()).metadata();
    expect(dimensions.width).toBe(size);
    expect(dimensions.height).toBe(size);
  }
  const apple = await request.get("/apple-touch-icon.png");
  expect(apple.status()).toBe(200);
  const appleDimensions = await sharp(await apple.body()).metadata();
  expect(appleDimensions.width).toBe(180);
  expect(appleDimensions.height).toBe(180);
});

test("Apple home-screen metadata uses the editable site name", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
  expect(html).toContain('name="apple-mobile-web-app-title" content="Words by Simran"');
  expect(html).toContain('name="application-name" content="Words by Simran"');
});
