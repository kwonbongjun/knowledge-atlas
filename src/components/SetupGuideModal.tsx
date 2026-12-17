"use client";

import React, { useState } from "react";
import { X, Copy, Check, Database } from "lucide-react";
import { KNOWLEDGE_SETUP_SQL } from "@/lib/supabase";

interface SetupGuideModalProps {
  open: boolean;
  onClose: () => void;
  onRetry?: () => void;
}

export function SetupGuideModal({
  open,
  onClose,
  onRetry,
}: SetupGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(KNOWLEDGE_SETUP_SQL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Supabase 테이블 생성 안내 (1회 실행)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-sm text-slate-600">
          <p>
            기존 Supabase 프로젝트의 <strong>SQL Editor &gt; New Query</strong>
            에서 아래 SQL을 실행하면{" "}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs font-mono">
              knowledge_nodes
            </code>
            와{" "}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs font-mono">
              knowledge_edges
            </code>{" "}
            테이블이 생성됩니다. (기존 <code>memos</code> 테이블은 건드리지
            않습니다.)
          </p>

          <div className="relative">
            <button
              type="button"
              onClick={handleCopy}
              className="absolute right-3 top-3 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  복사됨
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  SQL 복사
                </>
              )}
            </button>
            <pre className="bg-slate-950 text-sky-300 text-xs p-4 rounded-xl overflow-x-auto leading-relaxed font-mono">
              {KNOWLEDGE_SETUP_SQL}
            </pre>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 flex justify-end gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              실행 완료 · 다시 불러오기
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
