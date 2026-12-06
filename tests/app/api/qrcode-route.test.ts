import { beforeEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

const { qrcode } = vi.hoisted(() => ({
  qrcode: {
    toString: vi.fn(),
    toDataURL: vi.fn(),
    toBuffer: vi.fn(),
  },
}));

vi.mock("qrcode", () => ({ default: qrcode }));

import { GET } from "@/app/api/qrcode/route";

const req = (query: string) =>
  new NextRequest(`http://x/api/qrcode?${query}`);

async function body(res: Response) {
  return (await res.json()) as {
    code: number;
    msg: string;
    data: unknown;
  };
}

describe("GET /api/qrcode size 严格整数解析", () => {
  beforeEach(() => {
    qrcode.toString.mockReset().mockResolvedValue("<svg />");
    qrcode.toDataURL.mockReset().mockResolvedValue("data:image/png;base64,x");
    qrcode.toBuffer.mockReset().mockResolvedValue(Buffer.from("png"));
  });

  it.each(["1e3", "256abc", "256.5", "abc"])(
    "size=%s 返回 code=500，且不生成二维码",
    async (size) => {
      const b = await body(await GET(req(`text=x&size=${size}`)));

      expect(b.code).toBe(500);
      expect(b.msg).toBe("参数 size 必须在 64 ~ 1000 之间");
      expect(b.data).toBeNull();
      expect(qrcode.toString).not.toHaveBeenCalled();
      expect(qrcode.toDataURL).not.toHaveBeenCalled();
      expect(qrcode.toBuffer).not.toHaveBeenCalled();
    },
  );

  it.each(["64", "1000"])("size=%s 在下限/上限时成功", async (size) => {
    const res = await GET(req(`text=x&format=svg&size=${size}`));

    expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
    expect(await res.text()).toBe("<svg />");
    expect(qrcode.toString).toHaveBeenCalledWith("x", {
      type: "svg",
      width: Number(size),
    });
  });

  it.each(["63", "1001"])("size=%s 越界时拒绝", async (size) => {
    const b = await body(await GET(req(`text=x&size=${size}`)));

    expect(b.code).toBe(500);
    expect(qrcode.toBuffer).not.toHaveBeenCalled();
  });

  it("size 缺省时为 256", async () => {
    await GET(req("text=x"));

    expect(qrcode.toBuffer).toHaveBeenCalledWith("x", { width: 256 });
  });
});
