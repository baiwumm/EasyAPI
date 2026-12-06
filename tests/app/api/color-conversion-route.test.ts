import { beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

const { tinycolor, getTailwindColors } = vi.hoisted(() => ({
  tinycolor: vi.fn(),
  getTailwindColors: vi.fn(),
}));

vi.mock("tinycolor2", () => ({ default: tinycolor }));
vi.mock("uicolors-generator", () => ({ getTailwindColors }));

import { GET as colorConversion } from "@/app/api/color-conversion/route";
import { GET as tailwindPalette } from "@/app/api/tailwind-color-palette/route";

const req = (route: string, color: string) =>
  new NextRequest(`http://x/api/${route}?color=${encodeURIComponent(color)}`);

async function body(res: Response) {
  return (await res.json()) as { code: number; msg: string; data: unknown };
}

function validColor() {
  return {
    isValid: () => true,
    toHexString: () => "#ff0000",
    toRgbString: () => "rgb(255, 0, 0)",
    toHslString: () => "hsl(0, 100%, 50%)",
    toHsvString: () => "hsv(0, 100%, 100%)",
  };
}

describe("颜色参数长度上限", () => {
  beforeEach(() => {
    tinycolor.mockReset().mockReturnValue(validColor());
    getTailwindColors.mockReset().mockReturnValue({ 500: "#ff0000" });
  });

  for (const route of [
    { name: "color-conversion", fn: colorConversion },
    { name: "tailwind-color-palette", fn: tailwindPalette },
  ]) {
    it(`${route.name}: 65 字符在调用 tinycolor 前被拒`, async () => {
      const b = await body(await route.fn(req(route.name, "a".repeat(65))));

      expect(b.code).toBe(500);
      expect(b.msg).toBe("参数 color 长度不能超过 64 个字符");
      expect(b.data).toBeNull();
      expect(tinycolor).not.toHaveBeenCalled();
      expect(getTailwindColors).not.toHaveBeenCalled();
    });

    it(`${route.name}: 64 字符仍进入颜色解析`, async () => {
      const color = "a".repeat(64);
      const res = await route.fn(req(route.name, color));

      expect((await body(res)).code).toBe(200);
      expect(tinycolor).toHaveBeenCalledWith(color);
    });
  }
});

describe("颜色参数 trim", () => {
  beforeEach(() => {
    tinycolor.mockReset().mockReturnValue(validColor());
    getTailwindColors.mockReset().mockReturnValue({ 500: "#ff0000" });
  });

  it.each([
    { name: "color-conversion", fn: colorConversion },
    { name: "tailwind-color-palette", fn: tailwindPalette },
  ])("$name: 前导空格被移除后再解析", async ({ name, fn }) => {
    const res = await fn(req(name, " red "));

    expect((await body(res)).code).toBe(200);
    expect(tinycolor).toHaveBeenCalledWith("red");
  });
});
