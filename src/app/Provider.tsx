/*
 * @Author: 白雾茫茫丶<baiwumm.com>
 * @Date: 2026-01-22 09:42:15
 * @LastEditors: 白雾茫茫丶<baiwumm.com>
 * @LastEditTime: 2026-07-22 18:20:32
 * @Description: 上下文提供者
 */
"use client";
import type { FC, PropsWithChildren } from "react";

import { AppProgressProvider as ProgressProvider } from "@bprogress/next";
import dynamic from "next/dynamic";
import { SWRConfig } from "swr";

import Header from "@/components/Header";
import { swrConfig } from "@/lib/swr";

/** 返回顶部按钮：纯交互增强，首屏不需要，拆为独立 chunk 客户端懒加载 */
const BackTop = dynamic(() => import("@/components/BackTop"), { ssr: false });

const Providers: FC<PropsWithChildren> = ({ children }) => {
  return (
    <ProgressProvider
      shallowRouting
      color="var(--accent)"
      options={{ showSpinner: true }}
    >
      <SWRConfig value={swrConfig}>
        {/* 顶部 */}
        <Header />
        {/* 主体内容 */}
        <main className="flex-1 min-h-0 container mx-auto p-4 flex flex-col gap-4">
          {children}
        </main>
        <BackTop />
      </SWRConfig>
    </ProgressProvider>
  );
};

export default Providers;
