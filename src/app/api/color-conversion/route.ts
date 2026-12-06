import type { NextRequest } from "next/server";

import { NextResponse } from "next/server";
import tinycolor from "tinycolor2";

import { RESPONSE } from "@/enums";
import { catchError, responseMessage } from "@/lib/utils";

/*
 * @Author: 白雾茫茫丶<baiwumm.com>
 * @Date: 2026-03-03 11:16:56
 * @LastEditors: 白雾茫茫丶<baiwumm.com>
 * @LastEditTime: 2026-03-12 15:47:06
 * @Description: 颜色转换
 */

const MAX_COLOR_LENGTH = 64;

export async function GET(request: NextRequest) {
  try {
    // 解析 URL 查询参数
    const searchParams = request.nextUrl.searchParams;
    // 参数处理
    const c = searchParams.get("color")?.trim() || ""; // 需要转换的颜色，支持hex、rgb、hsl、hsv格式

    // 参数校验
    if (c.length > MAX_COLOR_LENGTH) {
      return NextResponse.json(
        responseMessage(
          null,
          `参数 color 长度不能超过 ${MAX_COLOR_LENGTH} 个字符`,
          RESPONSE.ERROR,
        ),
      );
    }

    const color = tinycolor(c);

    if (!color || !color.isValid()) {
      return NextResponse.json(
        responseMessage(null, "参数 color 不合法", RESPONSE.ERROR),
      );
    }

    const result = {
      hex: color.toHexString(),
      rgb: color.toRgbString(),
      hsl: color.toHslString(),
      hsv: color.toHsvString(),
    };

    return NextResponse.json(responseMessage(result));
  } catch (err) {
    return NextResponse.json(catchError(err));
  }
}
