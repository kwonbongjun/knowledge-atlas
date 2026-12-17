"use client";

import React, { useState, useMemo } from "react";
import {
  Save,
  Trash2,
  Eye,
  Pencil,
  Link2,
  ArrowLeftRight,
  Plus,
  Loader2,
} from "lucide-react";
import { KnowledgeEdge, KnowledgeNode } from "@/types/knowledge";
import {
  DEFAULT_DOMAIN,
  extractWikiLinks,
  getDomainStyle,
  normalizeDomain,
} from "@/constants/domains";

interface NotePanelProps {
  node: KnowledgeNode | null;
  allNodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  domains: string[];
  mode: "read" | "edit";
  onChangeMode: (mode: "read" | "edit") => void;
  onSave: (
    id: string,
    data: { title: string; content: string; domain: string }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNavigateByTitle: (title: string) => void;
  onSelectNode: (id: string) => void;
  onCreateNewNode: (initialTitle?: string) => void;
}

export function NotePanel({
  node,
  allNodes,
  edges,
  domains,
  mode,
  onChangeMode,
  onSave,
  onDelete,
  onNavigateByTitle,
  onSelectNode,
  onCreateNewNode,
}: NotePanelProps) {
  const [title, setTitle] = useState(node?.title ?? "");
  const [domain, setDomain] = useState(
    node ? normalizeDomain(node.domain) : DEFAULT_DOMAIN
  );
  const [content, setContent] = useState(node?.content ?? "");
  const [customDomain, setCustomDomain] = useState("");
  const [showCustomDomain, setShowCustomDomain] = useState(false);
  const [saving, setSaving] = useState(false);

  const nodeMap = useMemo(() => {
    const map = new Map<string, KnowledgeNode>();
    for (const n of allNodes) map.set(n.id, n);
    return map;
  }, [allNodes]);

  const titleSet = useMemo(() => {
    return new Set(allNodes.map((n) => n.title.trim().toLowerCase()));
  }, [allNodes]);

  // Backlinks: other nodes mentioning [[node.title]] in content
  const backlinks = useMemo(() => {
    if (!node) return [];
    const targetTitle = node.title.trim().toLowerCase();
    return allNodes.filter((other) => {
      if (other.id === node.id) return false;
      const refs = extractWikiLinks(other.content);
      return refs.some((r) => r.toLowerCase() === targetTitle);
    });
  }, [node, allNodes]);

  // Graph edges connected to current node
  const connectedEdges = useMemo(() => {
    if (!node) return [];
    return edges
      .filter((e) => e.source_id === node.id || e.target_id === node.id)
      .map((e) => {
        const isOutgoing = e.source_id === node.id;
        const peer = nodeMap.get(isOutgoing ? e.target_id : e.source_id);
        return peer ? { edge: e, peer, isOutgoing } : null;
      })
      .filter(Boolean) as {
      edge: KnowledgeEdge;
      peer: KnowledgeNode;
      isOutgoing: boolean;
    }[];
  }, [node, edges, nodeMap]);

  if (!node) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
        <p className="text-base font-semibold text-slate-700 mb-2">
          선택된 개념 노트가 없습니다
        </p>
        <p className="text-sm mb-4">
          왼쪽 목록에서 개념을 선택하거나 새 개념을 만들어 지식 지도를
          채워보세요.
        </p>
        <button
          type="button"
          onClick={() => onCreateNewNode()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" />새 개념 만들기
        </button>
      </div>
    );
  }

  const isDirty =
    title !== node.title ||
    content !== (node.content ?? "") ||
    domain !== normalizeDomain(node.domain);

  const handleSave = async () => {
    if (!title.trim()) {
      alert("개념 제목을 입력해주세요.");
      return;
    }
    setSaving(true);
    try {
      await onSave(node.id, {
        title: title.trim(),
        content,
        domain: normalizeDomain(domain),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleInsertWikiLink = (targetTitle: string) => {
    const token = `[[${targetTitle}]]`;
    setContent((prev) => (prev ? `${prev} ${token}` : token));
  };

  const renderContentWithLinks = (text: string) => {
    if (!text.trim()) {
      return (
        <p className="text-sm text-slate-400 italic">
          작성된 내용이 없습니다. 편집 모드에서 내용을 작성하거나{" "}
          <code>[[개념명]]</code>으로 다른 개념을 연결해보세요.
        </p>
      );
    }

    return text.split("\n").map((line, lineIdx) => {
      // Heading support (#, ##, ###)
      const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
      const isBullet = line.trimStart().startsWith("- ");
      const rawLine = headingMatch
        ? headingMatch[2]
        : isBullet
          ? line.trimStart().slice(2)
          : line;

      const parts = rawLine.split(/(\[\[[^\]]+\]\])/g);
      const renderedParts = parts.map((part, idx) => {
        const linkMatch = part.match(/^\[\[([^\]]+)\]\]$/);
        if (linkMatch) {
          const linkedTitle = linkMatch[1].trim();
          const exists = titleSet.has(linkedTitle.toLowerCase());
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onNavigateByTitle(linkedTitle)}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md text-xs font-semibold border cursor-pointer transition ${
                exists
                  ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                  : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
              }`}
              title={
                exists
                  ? `'${linkedTitle}' 노트로 이동`
                  : `'${linkedTitle}' 새 개념으로 만들기`
              }
            >
              <Link2 className="w-3 h-3" />
              {linkedTitle}
            </button>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });

      if (headingMatch) {
        const level = headingMatch[1].length;
        const sizeClass =
          level === 1
            ? "text-xl font-extrabold text-slate-900 mt-4 mb-2"
            : level === 2
              ? "text-lg font-bold text-slate-900 mt-3 mb-1.5"
              : "text-base font-bold text-slate-800 mt-2.5 mb-1";
        return (
          <div key={lineIdx} className={sizeClass}>
            {renderedParts}
          </div>
        );
      }

      if (isBullet) {
        return (
          <div
            key={lineIdx}
            className="flex items-start gap-2 text-sm sm:text-[15px] text-slate-700 leading-relaxed pl-2 my-1"
          >
            <span className="text-blue-500 font-bold mt-0.5">•</span>
            <div className="flex-1">{renderedParts}</div>
          </div>
        );
      }

      if (!rawLine.trim()) {
        return <div key={lineIdx} className="h-3" />;
      }

      return (
        <p
          key={lineIdx}
          className="text-sm sm:text-[15px] text-slate-700 leading-relaxed my-1.5"
        >
          {renderedParts}
        </p>
      );
    });
  };

  const domainStyle = getDomainStyle(domain);
  const availableDomains = domains.includes(domain)
    ? domains
    : [...domains, domain];

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Note Action Header */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMode("read")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              mode === "read"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            읽기
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("edit")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              mode === "edit"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            편집
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === "edit" && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white cursor-pointer transition"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {isDirty ? "저장" : "저장됨"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`'${node.title}' 노트를 삭제할까요?`)) {
                onDelete(node.id);
              }
            }}
            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
            title="노트 삭제"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-3xl mx-auto">
          {mode === "read" ? (
            <div>
              <span
                className={`inline-block text-xs font-bold px-2.5 py-1 rounded-full border mb-3 ${domainStyle.badge}`}
              >
                {normalizeDomain(node.domain)}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-5">
                {node.title}
              </h2>
              <div className="min-h-[180px]">
                {renderContentWithLinks(node.content)}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Domain Selector */}
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  분야 (Domain)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableDomains.map((d) => {
                    const active = domain === d;
                    const st = getDomainStyle(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDomain(d)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                          active
                            ? st.badge
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowCustomDomain((v) => !v)}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 cursor-pointer"
                  >
                    + 직접 입력
                  </button>
                </div>
                {showCustomDomain && (
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="text"
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                      placeholder="새 분야 (예: 생물학, 수학)"
                      className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customDomain.trim()) {
                          setDomain(customDomain.trim());
                          setCustomDomain("");
                          setShowCustomDomain(false);
                        }
                      }}
                      className="px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      적용
                    </button>
                  </div>
                )}
              </div>

              {/* Title */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="개념 제목 (예: 양자역학, 자유의지)"
                className="w-full text-2xl font-extrabold text-slate-900 border-b border-slate-200 pb-2 focus:outline-none focus:border-blue-500"
              />

              {/* Quick [[WikiLink]] Insert */}
              {allNodes.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="text-slate-400 font-medium">
                    빠른 연결 삽입:
                  </span>
                  {allNodes
                    .filter((n) => n.id !== node.id)
                    .slice(0, 6)
                    .map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleInsertWikiLink(n.title)}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer"
                      >
                        + [[{n.title}]]
                      </button>
                    ))}
                </div>
              )}

              {/* Content */}
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={13}
                placeholder={
                  "# 핵심 정의\n내용을 작성하세요.\n\n다른 개념을 연결하려면 [[결정론]] 처럼 대괄호 두 개로 감싸면 자동으로 링크와 그래프가 연결됩니다."
                }
                className="w-full text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-sans"
              />
            </div>
          )}

          {/* Backlinks & Graph Connections Panel */}
          <div className="mt-10 pt-6 border-t border-slate-200 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <ArrowLeftRight className="w-4 h-4 text-blue-600" />
              연결된 지식 네트워크 ({backlinks.length + connectedEdges.length})
            </div>

            {backlinks.length === 0 && connectedEdges.length === 0 ? (
              <p className="text-xs text-slate-400">
                아직 연결된 개념이 없습니다. 본문에{" "}
                <code>[[다른 개념]]</code>을 적거나{" "}
                <strong>지식 그래프</strong>에서 선으로 연결해 보세요.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {backlinks.map((b) => (
                  <button
                    key={`back-${b.id}`}
                    type="button"
                    onClick={() => onSelectNode(b.id)}
                    className="text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/60 hover:border-blue-200 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-blue-600 mb-0.5">
                      ← 본문에서 이 개념을 참조함
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {b.title}
                    </div>
                  </button>
                ))}

                {connectedEdges.map(({ edge, peer, isOutgoing }) => (
                  <button
                    key={`edge-${edge.id}`}
                    type="button"
                    onClick={() => onSelectNode(peer.id)}
                    className="text-left p-3 rounded-xl border border-slate-200 bg-white hover:bg-blue-50/60 hover:border-blue-200 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                      {isOutgoing ? "→ 연결됨" : "← 연결됨"}
                      {edge.label ? ` (${edge.label})` : ""}
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {peer.title}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
