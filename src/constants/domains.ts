export const ALL_DOMAIN = "전체";
export const DEFAULT_DOMAIN = "기타";

export const PRESET_DOMAINS = [
  "물리학",
  "철학",
  "경제",
  "컴퓨터",
  "신경과학",
  "기타",
] as const;

export interface DomainStyle {
  badge: string;
  nodeBorder: string;
  nodeBg: string;
  dot: string;
  hex: string;
}

const DOMAIN_STYLE_MAP: Record<string, DomainStyle> = {
  물리학: {
    badge: "bg-blue-50 text-blue-700 border-blue-200",
    nodeBorder: "#3B82F6",
    nodeBg: "#EFF6FF",
    dot: "bg-blue-500",
    hex: "#3B82F6",
  },
  철학: {
    badge: "bg-purple-50 text-purple-700 border-purple-200",
    nodeBorder: "#8B5CF6",
    nodeBg: "#F5F3FF",
    dot: "bg-purple-500",
    hex: "#8B5CF6",
  },
  경제: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    nodeBorder: "#10B981",
    nodeBg: "#ECFDF5",
    dot: "bg-emerald-500",
    hex: "#10B981",
  },
  컴퓨터: {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    nodeBorder: "#F59E0B",
    nodeBg: "#FFFBEB",
    dot: "bg-amber-500",
    hex: "#F59E0B",
  },
  신경과학: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    nodeBorder: "#F43F5E",
    nodeBg: "#FFF1F2",
    dot: "bg-rose-500",
    hex: "#F43F5E",
  },
  기타: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    nodeBorder: "#64748B",
    nodeBg: "#F8FAFC",
    dot: "bg-slate-500",
    hex: "#64748B",
  },
};

const CUSTOM_DOMAIN_STYLE: DomainStyle = {
  badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  nodeBorder: "#6366F1",
  nodeBg: "#EEF2FF",
  dot: "bg-indigo-500",
  hex: "#6366F1",
};

export function normalizeDomain(domain?: string | null): string {
  const trimmed = domain?.trim();
  return trimmed ? trimmed : DEFAULT_DOMAIN;
}

export function getDomainStyle(domain?: string | null): DomainStyle {
  const normalized = normalizeDomain(domain);
  return DOMAIN_STYLE_MAP[normalized] ?? CUSTOM_DOMAIN_STYLE;
}

export function buildDomainList(nodes: { domain?: string | null }[]): string[] {
  const seen = new Set<string>(PRESET_DOMAINS);
  const extras: string[] = [];

  for (const node of nodes) {
    const d = normalizeDomain(node.domain);
    if (!seen.has(d)) {
      seen.add(d);
      extras.push(d);
    }
  }

  return [...PRESET_DOMAINS, ...extras.sort((a, b) => a.localeCompare(b, "ko"))];
}

/** 본문에서 [[개념명]] 형태의 위키 링크 목록 추출 */
export function extractWikiLinks(content: string): string[] {
  const matches = content.matchAll(/\[\[([^\]]+)\]\]/g);
  const titles = new Set<string>();
  for (const match of matches) {
    const title = match[1]?.trim();
    if (title) titles.add(title);
  }
  return Array.from(titles);
}
