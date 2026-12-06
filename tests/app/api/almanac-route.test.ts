import { afterEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { GET } from "@/app/api/almanac/route";

const req = (query = "") =>
  new NextRequest(`http://x/api/almanac${query}`);

async function body(res: Response) {
  return (await res.json()) as {
    code: number;
    msg: string;
    data: Array<Record<string, unknown>>;
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/almanac", () => {
  it.each(["2026-2-3", "2026-02-30", "abc", "2026/02/03"])(
    "非法日期 %s 返回参数错误",
    async (date) => {
      const b = await body(await GET(req(`?date=${encodeURIComponent(date)}`)));

      expect(b.code).toBe(500);
      expect(b.msg).toBe("请输入合法的 YYYY-MM-DD 日期");
      expect(b.data).toBeNull();
    },
  );

  it("跨年日期保持输入公历日期，不因 UTC 解析偏移一天", async () => {
    const b = await body(await GET(req("?date=2026-01-01")));
    const rows = b.data as Array<{ date: string }>;

    expect(b.code).toBe(200);
    expect(rows).toHaveLength(12);
    expect(rows.every((row) => row.date === "2026-01-01")).toBe(true);
  });

  it("闰日合法，且输出日期补零保持 YYYY-MM-DD", async () => {
    const b = await body(await GET(req("?date=2024-02-29")));
    const rows = b.data as Array<{ date: string }>;

    expect(b.code).toBe(200);
    expect(rows).toHaveLength(12);
    expect(rows.every((row) => row.date === "2024-02-29")).toBe(true);
  });

  it("子时提前，12 个时辰覆盖完整一天", async () => {
    const b = await body(await GET(req("?date=2026-12-31")));
    const rows = b.data as Array<{ hours: string; hour: string }>;

    expect(rows[0]?.hours).toBe("23:00-00:59");
    expect(rows[0]?.hour).toBe("子时");
    expect(rows.at(-1)?.hours).toBe("21:00-22:59");
    expect(new Set(rows.map((row) => row.hours)).size).toBe(12);
  });

  it("未传 date 时使用当前日期", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T12:00:00Z"));

    const b = await body(await GET(req()));
    const rows = b.data as Array<{ date: string }>;

    expect(rows.every((row) => row.date === "2026-12-06")).toBe(true);
  });

  it("响应带一天缓存头", async () => {
    const res = await GET(req("?date=2026-12-31"));

    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400");
  });
});
