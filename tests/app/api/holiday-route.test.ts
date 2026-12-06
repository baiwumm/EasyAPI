import { afterEach, describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { GET } from "@/app/api/holiday/route";

interface HolidayResult {
  name: string;
  start: string;
  end: string;
  distance: number;
  length: number;
  balance: number;
  work: string[];
}

const req = (year?: string) =>
  new NextRequest(
    `http://x/api/holiday${year === undefined ? "" : `?year=${encodeURIComponent(year)}`}`,
  );

async function body(res: Response) {
  return (await res.json()) as {
    code: number;
    msg: string;
    data: HolidayResult[];
  };
}

function setToday(date: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${date}T12:00:00Z`));
}

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/holiday", () => {
  it("未传 year 时返回当前年度数据", async () => {
    setToday("2025-06-01");

    const b = await body(await GET(req()));

    expect(b.code).toBe(200);
    expect(b.data.length).toBeGreaterThan(0);
    expect(b.data.every((item) => item.start.startsWith("2025-"))).toBe(true);
  });

  it("year 非数字时回退当前年度", async () => {
    setToday("2025-06-01");

    const defaultBody = await body(await GET(req()));
    const invalidBody = await body(await GET(req("abc")));

    expect(invalidBody.data).toEqual(defaultBody.data);
  });

  it("year 低于 2022 时钳制到 2022", async () => {
    setToday("2025-06-01");

    const b = await body(await GET(req("1900")));

    expect(b.data.every((item) => item.start.startsWith("2022-"))).toBe(true);
  });

  it("year 高于当前年度时钳制到当前年度", async () => {
    setToday("2025-06-01");

    const b = await body(await GET(req("9999")));

    expect(b.data.every((item) => item.start.startsWith("2025-"))).toBe(true);
  });

  it("春节保留假期前出现的调休工作日，且长度按首尾日期计算", async () => {
    setToday("2024-01-01");

    const b = await body(await GET(req("2024")));
    const springFestival = b.data.find((item) => item.name === "春节");

    expect(springFestival).toMatchObject({
      start: "2024-02-10",
      end: "2024-02-17",
      length: 8,
      balance: 8,
    });
    expect(springFestival?.work).toEqual(
      expect.arrayContaining(["2024-02-04", "2024-02-18"]),
    );
  });

  it("假期进行中按剩余天数计算 balance", async () => {
    setToday("2024-02-12");

    const b = await body(await GET(req("2024")));
    const springFestival = b.data.find((item) => item.name === "春节");

    expect(springFestival?.balance).toBe(6);
    expect(springFestival?.distance).toBe(-2);
  });

  it("假期结束后 balance 为 0", async () => {
    setToday("2024-03-01");

    const b = await body(await GET(req("2024")));
    const springFestival = b.data.find((item) => item.name === "春节");

    expect(springFestival?.balance).toBe(0);
  });

  it("响应带一天缓存头", async () => {
    setToday("2025-06-01");

    const res = await GET(req("2025"));

    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400");
  });
});
