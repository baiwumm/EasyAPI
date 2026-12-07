import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

/* eslint-disable @next/next/no-img-element -- ImageResponse 由 satori 渲染，只支持原生 <img>，next/image 在这里无法工作 */
import { ImageResponse } from "next/og";

import { AUTHOR_HANDLE, getGithubAuthor } from "@/lib/author";

export const alt = process.env.NEXT_PUBLIC_APP_TITLE;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";
// F4：OG 图内容固定、不依赖请求参数，缓存一天，
// 社交爬虫反复抓取时不再每次重渲染 ImageResponse
export const revalidate = 86400;

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://api.baiwumm.com";
const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "EasyApi";
const APP_TITLE =
  process.env.NEXT_PUBLIC_APP_TITLE || "一个把常用 API 收拾得干干净净的小站";
const APP_HOST = APP_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
const TECH_TAGS = ["React", "Next.js", "HeroUI", "Tailwind CSS"];

// 主题色：取自 globals.css --accent: oklch(73.06% 0.1911 137.23) → #67C23A
// 标签文字用主题色深色变体保证对比度，标签底色用浅色变体
const THEME_COLOR = "#2B5318";
const THEME_SOFT = "#D9F0D0"; // 主题色浅色变体，用作标签底色

const ASSET_MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

// Vercel 最佳实践：静态 I/O 提升到模块级，只读一次，避免每次请求重复 readFile
const logoAsset = publicAssetToDataUrl("logo-256.png");
const previewAsset = publicAssetToDataUrl("light.png");
const avatarAsset = publicAssetToDataUrl("avatar.png");

// 作者头像：优先 GitHub 账户头像（revalidate 缓存），抓取失败回退本地 avatar.png
async function resolveAuthorAvatar(avatarUrl: string) {
  try {
    const res = await fetch(avatarUrl, { next: { revalidate: 86400 } });

    if (res.ok) {
      const buffer = await res.arrayBuffer();
      const contentType = res.headers.get("content-type") ?? "image/png";

      return `data:${contentType};base64,${Buffer.from(buffer).toString("base64")}`;
    }
  } catch {
    // 网络失败走本地兜底
  }

  return avatarAsset;
}

export default async function OpenGraphImage() {
  const [logoUrl, previewUrl, author] = await Promise.all([
    logoAsset,
    previewAsset,
    getGithubAuthor(),
  ]);
  const avatarUrl = await resolveAuthorAvatar(author.avatarUrl);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 50%, #e2e8f0 100%)",
        color: "#1A1A1A",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "1104px",
          height: "534px",
          display: "flex",
          borderRadius: "24px",
          background: "rgba(255, 255, 255, 0.95)",
          boxShadow: "0 25px 80px rgba(0, 0, 0, 0.1)",
          padding: "41px",
          boxSizing: "border-box",
          gap: "36px",
        }}
      >
        <div
          style={{
            width: "46%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "6px 0 8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              alignSelf: "flex-start",
              borderRadius: "9999px",
              border: "1px solid rgba(255, 255, 255, 0.7)",
              background:
                "linear-gradient(135deg, rgba(255, 255, 255, 0.7) 0%, rgba(255, 255, 255, 0.35) 100%)",
              backdropFilter: "blur(12px)",
              boxShadow:
                "0 8px 24px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
              padding: "12px 18px",
            }}
          >
            <img
              alt={APP_NAME}
              height={28}
              src={logoUrl}
              style={{
                borderRadius: "8px",
              }}
              width={28}
            />
            <div
              style={{
                display: "flex",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: "#1A1A1A",
                }}
              >
                {APP_NAME}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              maxWidth: "430px",
              marginTop: "-24px",
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: 38,
                fontWeight: 900,
                lineHeight: 1.2,
                letterSpacing: "-0.04em",
                color: "#1A1A1A",
              }}
            >
              {APP_TITLE}
            </h1>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              {TECH_TAGS.map((tag) => (
                <span
                  key={tag}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "6px 14px",
                    borderRadius: "9999px",
                    background: THEME_SOFT,
                    color: THEME_COLOR,
                    fontSize: 14,
                    fontWeight: 600,
                    lineHeight: 1.2,
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              alignSelf: "flex-start",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "48px",
                height: "48px",
                borderRadius: "9999px",
                overflow: "hidden",
              }}
            >
              <img
                alt={author.name}
                height={48}
                src={avatarUrl}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: "9999px",
                }}
                width={48}
              />
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#1A1A1A",
                }}
              >
                {author.name}
              </span>
              <span
                style={{
                  fontSize: 14,
                  color: "#666666",
                }}
              >
                {author.bio ?? AUTHOR_HANDLE}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            width: "54%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 16px 16px 0",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              borderRadius: "16px",
              overflow: "hidden",
              background: "linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%)",
              border: "1px solid rgba(15, 23, 42, 0.08)",
              boxShadow: "0 28px 80px rgba(15, 23, 42, 0.12)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "12px 16px",
                background: "rgba(255, 255, 255, 0.75)",
                borderBottom: "1px solid rgba(15, 23, 42, 0.08)",
                position: "relative",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  position: "absolute",
                  left: "22px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: 12,
                    height: 12,
                    borderRadius: "9999px",
                    background: "#F87171",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    width: 12,
                    height: 12,
                    borderRadius: "9999px",
                    background: "#FBBF24",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    width: 12,
                    height: 12,
                    borderRadius: "9999px",
                    background: "#4ADE80",
                  }}
                />
              </div>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: "250px",
                  height: "34px",
                  padding: "0 18px",
                  borderRadius: "9999px",
                  background: "#F1F5F9",
                  border: "1px solid rgba(15, 23, 42, 0.06)",
                  fontSize: 16,
                  color: "#64748B",
                }}
              >
                https://
                {APP_HOST}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                padding: "15px",
                alignItems: "flex-start",
                background: "#FFFFFF",
              }}
            >
              <img
                alt={`${APP_NAME} preview`}
                height={430}
                src={previewUrl}
                style={{
                  width: "100%",
                  height: "259px",
                  borderRadius: "12px",
                  objectFit: "cover",
                  objectPosition: "top center",
                  border: "1px solid rgba(15, 23, 42, 0.08)",
                }}
                width={560}
              />
            </div>
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
    },
  );
}

async function publicAssetToDataUrl(filename: string) {
  const filePath = join(process.cwd(), "public", filename);
  const mimeType = ASSET_MIME_TYPES[extname(filename).toLowerCase()];

  if (!mimeType) {
    throw new Error(`Unsupported OG asset type: ${filename}`);
  }

  const buffer = await readFile(filePath);

  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}
