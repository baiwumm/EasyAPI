import { describe, expect, it } from "vitest";

import { NextRequest } from "next/server";

import { GET } from "@/app/api/idcard/route";

const req = (id?: string) =>
  new NextRequest(
    `http://x/api/idcard${id === undefined ? "" : `?id=${encodeURIComponent(id)}`}`,
  );

async function body(res: Response) {
  return (await res.json()) as {
    code: number;
    msg: string;
    data: Record<string, unknown> | null;
  };
}

describe("GET /api/idcard", () => {
  it.each([
    undefined,
    "",
    "123",
    "110105194912310021",
    "11010519491331002X",
  ])("非法身份证 %s 返回参数错误", async (id) => {
    const b = await body(await GET(req(id)));

    expect(b.code).toBe(500);
    expect(b.msg).toBe("身份证不合法！");
    expect(b.data).toBeNull();
  });

  it("合法身份证返回解析信息", async () => {
    const b = await body(await GET(req("11010519491231002X")));

    expect(b.code).toBe(200);
    expect(b.data).toMatchObject({
      valid: true,
      gender: "F",
      birthday: 19491231,
      province: { code: "110000", text: "北京市" },
      city: { code: "110100", text: "市辖区" },
      area: { code: "110105", text: "朝阳区" },
      cardType: 1,
      cardText: "大陆",
      address: "北京市市辖区朝阳区",
    });
  });

  it("校验位错误不会返回解析信息", async () => {
    const b = await body(await GET(req("110105194912310021")));

    expect(b.code).toBe(500);
    expect(b.data).toBeNull();
  });
});
