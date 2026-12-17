"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Session } from "@supabase/supabase-js";
import {
  Network,
  FileText,
  List,
  Plus,
  Search,
  LogOut,
  Database,
  Sparkles,
  Loader2,
  X,
} from "lucide-react";
import { KnowledgeEdge, KnowledgeNode } from "@/types/knowledge";
import {
  ALL_DOMAIN,
  buildDomainList,
  getDomainStyle,
  normalizeDomain,
} from "@/constants/domains";
import {
  isMissingTableError,
  isSupabaseConfigured,
  knowledgeService,
  supabase,
} from "@/lib/supabase";
import { AuthScreen } from "@/components/AuthScreen";
import { NotePanel } from "@/components/NotePanel";
import { KnowledgeGraph } from "@/components/KnowledgeGraph";
import { SetupGuideModal } from "@/components/SetupGuideModal";

export default function HomePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState(
    Boolean(supabase && isSupabaseConfigured)
  );

  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [edges, setEdges] = useState<KnowledgeEdge[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<string>(ALL_DOMAIN);
  const [searchQuery, setSearchQuery] = useState("");

  // Desktop tab ("note" | "graph") & Mobile tab ("list" | "note" | "graph")
  const [workspaceTab, setWorkspaceTab] = useState<"note" | "graph">("note");
  const [mobileTab, setMobileTab] = useState<"list" | "note" | "graph">("list");
  const [noteMode, setNoteMode] = useState<"read" | "edit">("read");

  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [needsTableSetup, setNeedsTableSetup] = useState(false);

  // Auth listener
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      return;
    }

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (s) setLoadingData(true);
      setSession(s);
      setAuthChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        setLoadingData(true);
      } else {
        setNodes([]);
        setEdges([]);
        setSelectedNodeId(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadAtlas = useCallback(async () => {
    if (!session) return;
    setLoadingData(true);
    try {
      const data = await knowledgeService.fetchAll();
      setNodes(data.nodes);
      setEdges(data.edges);
      setNeedsTableSetup(false);
      setSelectedNodeId((prev) => {
        if (prev && data.nodes.some((n) => n.id === prev)) return prev;
        return data.nodes[0]?.id ?? null;
      });
    } catch (err) {
      if (isMissingTableError(err)) {
        setNeedsTableSetup(true);
        setSetupModalOpen(true);
      } else {
        console.error("Failed to fetch atlas:", err);
      }
    } finally {
      setLoadingData(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    knowledgeService
      .fetchAll()
      .then((data) => {
        if (cancelled) return;
        setNodes(data.nodes);
        setEdges(data.edges);
        setNeedsTableSetup(false);
        setSelectedNodeId((prev) => {
          if (prev && data.nodes.some((n) => n.id === prev)) return prev;
          return data.nodes[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        if (isMissingTableError(err)) {
          setNeedsTableSetup(true);
          setSetupModalOpen(true);
        } else {
          console.error("Failed to fetch atlas:", err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const domains = useMemo(() => buildDomainList(nodes), [nodes]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      const matchDomain =
        selectedDomain === ALL_DOMAIN ||
        normalizeDomain(n.domain) === selectedDomain;
      if (!matchDomain) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      );
    });
  }, [nodes, selectedDomain, searchQuery]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const handleSelectNode = (id: string, nextMode?: "read" | "edit") => {
    setSelectedNodeId(id);
    setWorkspaceTab("note");
    setMobileTab("note");
    if (nextMode) setNoteMode(nextMode);
  };

  const handleCreateNode = async (initialTitle?: string) => {
    const title =
      initialTitle?.trim() ||
      window.prompt("새 개념 제목을 입력하세요 (예: 양자역학)")?.trim();
    if (!title) return;

    const existing = nodes.find(
      (n) => n.title.trim().toLowerCase() === title.toLowerCase()
    );
    if (existing) {
      handleSelectNode(existing.id, "read");
      return;
    }

    try {
      const created = await knowledgeService.createNode({
        title,
        domain: selectedDomain !== ALL_DOMAIN ? selectedDomain : "기타",
        pos_x: 120 + (nodes.length % 4) * 230,
        pos_y: 80 + Math.floor(nodes.length / 4) * 140,
      });
      setNodes((prev) => [created, ...prev]);
      handleSelectNode(created.id, "edit");
    } catch (err) {
      if (isMissingTableError(err)) {
        setSetupModalOpen(true);
      } else {
        alert("노트 생성 중 오류가 발생했습니다.");
      }
    }
  };

  const handleSaveNode = async (
    id: string,
    data: { title: string; content: string; domain: string }
  ) => {
    const updated = await knowledgeService.updateNode(id, data);
    setNodes((prev) => prev.map((n) => (n.id === id ? updated : n)));
  };

  const handleDeleteNode = async (id: string) => {
    await knowledgeService.deleteNode(id);
    const nextNodes = nodes.filter((n) => n.id !== id);
    setNodes(nextNodes);
    setEdges((prev) =>
      prev.filter((e) => e.source_id !== id && e.target_id !== id)
    );
    if (selectedNodeId === id) {
      setSelectedNodeId(nextNodes[0]?.id ?? null);
    }
  };

  const handleMoveNode = async (id: string, x: number, y: number) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pos_x: x, pos_y: y } : n))
    );
    try {
      await knowledgeService.updateNode(id, { pos_x: x, pos_y: y });
    } catch (err) {
      console.error("Failed to save node position:", err);
    }
  };

  const handleCreateEdge = async (
    sourceId: string,
    targetId: string,
    label: string
  ) => {
    try {
      const created = await knowledgeService.createEdge({
        source_id: sourceId,
        target_id: targetId,
        label,
      });
      setEdges((prev) => [...prev, created]);
    } catch (err) {
      console.error("Failed to create edge:", err);
    }
  };

  const handleDeleteEdge = async (edgeId: string) => {
    try {
      await knowledgeService.deleteEdge(edgeId);
      setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    } catch (err) {
      console.error("Failed to delete edge:", err);
    }
  };

  const handleNavigateByTitle = async (targetTitle: string) => {
    const found = nodes.find(
      (n) => n.title.trim().toLowerCase() === targetTitle.trim().toLowerCase()
    );
    if (found) {
      handleSelectNode(found.id, "read");
      return;
    }
    if (
      window.confirm(
        `'${targetTitle}' 개념 노트가 아직 없습니다. 새로 만들까요?`
      )
    ) {
      await handleCreateNode(targetTitle);
    }
  };

  const handleCreateSampleAtlas = async () => {
    setLoadingData(true);
    try {
      const newton = await knowledgeService.createNode({
        title: "고전역학",
        domain: "물리학",
        content:
          "# 핵심\n초기 조건이 결정되면 미래 상태가 하나로 정해지는 결정론적 세계관.\n\n- [[결정론]]의 과학적 토대\n- 미시 세계에서는 [[양자역학]]으로 확장됨",
        pos_x: 60,
        pos_y: 80,
      });
      const quantum = await knowledgeService.createNode({
        title: "양자역학",
        domain: "물리학",
        content:
          "# 핵심\n파동함수와 확률로 미시 세계를 기술하는 이론.\n\n- [[자유의지]]와 비결정론 논의에 자주 인용됨",
        pos_x: 60,
        pos_y: 260,
      });
      const determinism = await knowledgeService.createNode({
        title: "결정론",
        domain: "철학",
        content:
          "# 핵심\n모든 사건이 선행 원인과 법칙에 의해 필연적으로 결정된다는 입장.\n\n- [[고전역학]]과 맞닿아 있으며 [[자유의지]]와 대립 또는 양립론으로 이어짐",
        pos_x: 360,
        pos_y: 80,
      });
      const freeWill = await knowledgeService.createNode({
        title: "자유의지",
        domain: "철학",
        content:
          "# 핵심\n스스로 선택하고 행동할 수 있는 능력에 대한 철학·과학적 탐구.\n\n- [[결정론]]과의 양립 가능성 논의\n- [[양자역학]]의 확률성과의 관계",
        pos_x: 360,
        pos_y: 260,
      });

      const edge1 = await knowledgeService.createEdge({
        source_id: newton.id,
        target_id: determinism.id,
        label: "기반",
      });
      const edge2 = await knowledgeService.createEdge({
        source_id: determinism.id,
        target_id: freeWill.id,
        label: "쟁점",
      });

      setNodes([freeWill, determinism, quantum, newton]);
      setEdges([edge1, edge2]);
      setSelectedNodeId(freeWill.id);
      setWorkspaceTab("graph");
      setMobileTab("graph");
    } catch (err) {
      if (isMissingTableError(err)) {
        setSetupModalOpen(true);
      }
    } finally {
      setLoadingData(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <p className="text-sm">세션 확인 중...</p>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-slate-900">
            Supabase 환경변수 설정 필요
          </h1>
          <p className="text-sm text-slate-600">
            <code>.env.example</code>을 <code>.env.local</code>로 복사한 뒤{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code>과{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>를 입력해 주세요.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* Top Navbar */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Network className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              Knowledge Atlas
            </h1>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">
              {session.user.email} · 개념 {nodes.length}개 · 연결{" "}
              {edges.length}개
            </p>
          </div>
        </div>

        {/* Desktop Mode Switch */}
        <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setWorkspaceTab("note")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
              workspaceTab === "note"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            노트 보기
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab("graph")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
              workspaceTab === "graph"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            지식 그래프
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSetupModalOpen(true)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              needsTableSetup
                ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
            title="Supabase 테이블 SQL 안내"
          >
            <Database className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">DB 설정</span>
          </button>

          <button
            type="button"
            onClick={() => handleCreateNode()}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">새 개념</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm("로그아웃 하시겠습니까?")) {
                supabase?.auth.signOut();
              }
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            title="로그아웃"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar: visible on desktop OR mobileTab === 'list' */}
        <aside
          className={`${
            mobileTab === "list" ? "flex w-full" : "hidden"
          } md:flex md:w-72 lg:w-80 shrink-0 flex-col bg-white border-r border-slate-200 min-h-0`}
        >
          {/* Search */}
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="개념 제목, 내용 검색..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Domain Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[ALL_DOMAIN, ...domains].map((d) => {
                const active = selectedDomain === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDomain(d)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition ${
                      active
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Node List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {loadingData ? (
              <div className="py-12 flex flex-col items-center text-slate-400 gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                <span className="text-xs">불러오는 중...</span>
              </div>
            ) : nodes.length === 0 ? (
              <div className="p-4 text-center space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  아직 등록된 개념 노트가 없습니다.
                </p>
                {!needsTableSetup && (
                  <button
                    type="button"
                    onClick={handleCreateSampleAtlas}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    물리·철학 샘플 지도 채우기
                  </button>
                )}
              </div>
            ) : filteredNodes.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-8">
                조건에 맞는 개념이 없습니다.
              </p>
            ) : (
              filteredNodes.map((item) => {
                const active = item.id === selectedNodeId;
                const st = getDomainStyle(item.domain);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNode(item.id, "read")}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      active
                        ? "bg-blue-50/70 border-blue-300"
                        : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                      <span className="text-[11px] font-semibold text-slate-500">
                        {normalizeDomain(item.domain)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {item.content
                        ? item.content.replace(/[#*\[\]]/g, "")
                        : "내용 없음"}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Panel: visible on desktop OR mobileTab !== 'list' */}
        <main
          className={`${
            mobileTab !== "list" ? "flex" : "hidden"
          } md:flex flex-1 flex-col min-w-0 min-h-0`}
        >
          {/* On desktop use workspaceTab; on mobile use mobileTab */}
          <div className="hidden md:block flex-1 min-h-0">
            {workspaceTab === "note" ? (
              <NotePanel
                key={selectedNode?.id ?? "empty"}
                node={selectedNode}
                allNodes={nodes}
                edges={edges}
                domains={domains}
                mode={noteMode}
                onChangeMode={setNoteMode}
                onSave={handleSaveNode}
                onDelete={handleDeleteNode}
                onNavigateByTitle={handleNavigateByTitle}
                onSelectNode={(id) => handleSelectNode(id, "read")}
                onCreateNewNode={handleCreateNode}
              />
            ) : (
              <KnowledgeGraph
                nodes={nodes}
                edges={edges}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onMoveNode={handleMoveNode}
                onCreateEdge={handleCreateEdge}
                onDeleteEdge={handleDeleteEdge}
              />
            )}
          </div>

          <div className="block md:hidden flex-1 min-h-0">
            {mobileTab === "note" && (
              <NotePanel
                key={selectedNode?.id ?? "empty-mobile"}
                node={selectedNode}
                allNodes={nodes}
                edges={edges}
                domains={domains}
                mode={noteMode}
                onChangeMode={setNoteMode}
                onSave={handleSaveNode}
                onDelete={handleDeleteNode}
                onNavigateByTitle={handleNavigateByTitle}
                onSelectNode={(id) => handleSelectNode(id, "read")}
                onCreateNewNode={handleCreateNode}
              />
            )}
            {mobileTab === "graph" && (
              <KnowledgeGraph
                nodes={nodes}
                edges={edges}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => handleSelectNode(id, "read")}
                onMoveNode={handleMoveNode}
                onCreateEdge={handleCreateEdge}
                onDeleteEdge={handleDeleteEdge}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden h-14 shrink-0 bg-white border-t border-slate-200 grid grid-cols-3">
        <button
          type="button"
          onClick={() => setMobileTab("list")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            mobileTab === "list" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <List className="w-4 h-4" />
          목록 ({nodes.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("note")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            mobileTab === "note" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <FileText className="w-4 h-4" />
          노트
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("graph")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            mobileTab === "graph" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <Network className="w-4 h-4" />
          그래프
        </button>
      </nav>

      <SetupGuideModal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        onRetry={loadAtlas}
      />
    </div>
  );
}
