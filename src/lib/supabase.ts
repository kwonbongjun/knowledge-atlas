import { createClient } from "@supabase/supabase-js";
import { KnowledgeEdge, KnowledgeNode } from "@/types/knowledge";
import { normalizeDomain } from "@/constants/domains";

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
export const SUPABASE_ANON_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
).trim();

export const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes("your-project");

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

export function isMissingTableError(error: unknown): boolean {
  const err = error as { code?: string; message?: string } | null;
  const msg = String(err?.message ?? "");
  return (
    err?.code === "PGRST205" ||
    err?.code === "42P01" ||
    msg.includes("knowledge_nodes") ||
    msg.includes("knowledge_edges")
  );
}

export const KNOWLEDGE_SETUP_SQL = `-- Knowledge Atlas 전용 테이블 생성 (기존 memos 테이블과 완전 분리, auth.users 계정 공유)
create table if not exists public.knowledge_nodes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  content text default '',
  domain text default '기타',
  pos_x double precision default 0,
  pos_y double precision default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.knowledge_edges (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  source_id uuid references public.knowledge_nodes(id) on delete cascade not null,
  target_id uuid references public.knowledge_nodes(id) on delete cascade not null,
  label text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS 보안 활성화 (본인 데이터만 접근 가능)
alter table public.knowledge_nodes enable row level security;
alter table public.knowledge_edges enable row level security;

drop policy if exists "Users can only access their own knowledge nodes" on public.knowledge_nodes;
create policy "Users can only access their own knowledge nodes"
on public.knowledge_nodes for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can only access their own knowledge edges" on public.knowledge_edges;
create policy "Users can only access their own knowledge edges"
on public.knowledge_edges for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);`;

async function requireUser() {
  if (!supabase) {
    throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("로그인이 필요합니다.");
  }
  return { client: supabase, user };
}

export const knowledgeService = {
  async fetchAll(): Promise<{
    nodes: KnowledgeNode[];
    edges: KnowledgeEdge[];
  }> {
    if (!supabase) return { nodes: [], edges: [] };

    const [nodesRes, edgesRes] = await Promise.all([
      supabase
        .from("knowledge_nodes")
        .select("*")
        .order("updated_at", { ascending: false }),
      supabase
        .from("knowledge_edges")
        .select("*")
        .order("created_at", { ascending: true }),
    ]);

    if (nodesRes.error) throw nodesRes.error;
    if (edgesRes.error) throw edgesRes.error;

    return {
      nodes: nodesRes.data ?? [],
      edges: edgesRes.data ?? [],
    };
  },

  async createNode(params: {
    title: string;
    content?: string;
    domain?: string;
    pos_x?: number;
    pos_y?: number;
  }): Promise<KnowledgeNode> {
    const { client, user } = await requireUser();
    const { data, error } = await client
      .from("knowledge_nodes")
      .insert([
        {
          user_id: user.id,
          title: params.title.trim(),
          content: params.content ?? "",
          domain: normalizeDomain(params.domain),
          pos_x: params.pos_x ?? Math.round(Math.random() * 320),
          pos_y: params.pos_y ?? Math.round(Math.random() * 240),
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateNode(
    id: string,
    patch: Partial<
      Pick<KnowledgeNode, "title" | "content" | "domain" | "pos_x" | "pos_y">
    >
  ): Promise<KnowledgeNode> {
    if (!supabase) {
      throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
    }
    const payload: Record<string, unknown> = {
      ...patch,
      updated_at: new Date().toISOString(),
    };
    if (patch.domain !== undefined) {
      payload.domain = normalizeDomain(patch.domain);
    }
    if (patch.title !== undefined) {
      payload.title = patch.title.trim();
    }

    const { data, error } = await supabase
      .from("knowledge_nodes")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteNode(id: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase
      .from("knowledge_nodes")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },

  async createEdge(params: {
    source_id: string;
    target_id: string;
    label?: string;
  }): Promise<KnowledgeEdge> {
    const { client, user } = await requireUser();
    const { data, error } = await client
      .from("knowledge_edges")
      .insert([
        {
          user_id: user.id,
          source_id: params.source_id,
          target_id: params.target_id,
          label: params.label?.trim() ?? "",
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteEdge(id: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase
      .from("knowledge_edges")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
};
