"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  Connection,
  MarkerType,
  Handle,
  Position,
  NodeProps,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { KnowledgeEdge, KnowledgeNode } from "@/types/knowledge";
import { extractWikiLinks, getDomainStyle } from "@/constants/domains";

interface AtlasNodeData extends Record<string, unknown> {
  title: string;
  domain: string;
  isSelected: boolean;
  linkCount: number;
}

function ConceptNode({ data }: NodeProps<Node<AtlasNodeData>>) {
  const style = getDomainStyle(data.domain);

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border-2 shadow-sm min-w-[150px] max-w-[220px] ${
        data.isSelected ? "ring-2 ring-blue-500 ring-offset-2" : ""
      }`}
      style={{
        backgroundColor: style.nodeBg,
        borderColor: style.nodeBorder,
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-slate-400 !border-white"
      />
      <div className="flex items-center justify-between gap-2 mb-1">
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 border"
          style={{ color: style.hex, borderColor: style.nodeBorder }}
        >
          {data.domain}
        </span>
        {data.linkCount > 0 && (
          <span className="text-[10px] text-slate-500 font-medium">
            연결 {data.linkCount}
          </span>
        )}
      </div>
      <div className="text-xs font-bold text-slate-900 truncate">
        {data.title}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-blue-500 !border-white"
      />
    </div>
  );
}

const nodeTypes = { concept: ConceptNode };

interface KnowledgeGraphProps {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onCreateEdge: (sourceId: string, targetId: string, label: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

function buildEdgesAndCounts(nodes: KnowledgeNode[], edges: KnowledgeEdge[]) {
  const titleToNode = new Map<string, KnowledgeNode>();
  for (const n of nodes) {
    titleToNode.set(n.title.trim().toLowerCase(), n);
  }

  const linkCounts = new Map<string, number>();
  const bump = (id: string) =>
    linkCounts.set(id, (linkCounts.get(id) ?? 0) + 1);

  const builtEdges: Edge[] = edges.map((e) => {
    bump(e.source_id);
    bump(e.target_id);
    return {
      id: e.id,
      source: e.source_id,
      target: e.target_id,
      label: e.label || undefined,
      animated: false,
      style: { stroke: "#2563EB", strokeWidth: 2 },
      labelStyle: { fontSize: 11, fill: "#1E40AF", fontWeight: 600 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#2563EB" },
      data: { manual: true },
    };
  });

  const manualPairs = new Set(
    edges.map((e) => `${e.source_id}->${e.target_id}`)
  );

  for (const n of nodes) {
    const refs = extractWikiLinks(n.content);
    for (const refTitle of refs) {
      const target = titleToNode.get(refTitle.toLowerCase());
      if (target && target.id !== n.id) {
        const pairKey = `${n.id}->${target.id}`;
        if (!manualPairs.has(pairKey)) {
          manualPairs.add(pairKey);
          bump(n.id);
          bump(target.id);
          builtEdges.push({
            id: `wiki-${n.id}-${target.id}`,
            source: n.id,
            target: target.id,
            label: "참조",
            style: {
              stroke: "#94A3B8",
              strokeWidth: 1.5,
              strokeDasharray: "5 4",
            },
            labelStyle: { fontSize: 10, fill: "#64748B" },
            markerEnd: { type: MarkerType.ArrowClosed, color: "#94A3B8" },
            data: { manual: false },
          });
        }
      }
    }
  }

  return { rfEdges: builtEdges, linkCounts };
}

function KnowledgeGraphInner({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  onMoveNode,
  onCreateEdge,
  onDeleteEdge,
}: KnowledgeGraphProps) {
  const [edgeLabelInput, setEdgeLabelInput] = useState("연결");
  const { setNodes } = useReactFlow<Node<AtlasNodeData>>();

  const { rfEdges, linkCounts } = useMemo(
    () => buildEdgesAndCounts(nodes, edges),
    [nodes, edges]
  );

  const [initialNodes] = useState<Node<AtlasNodeData>[]>(() =>
    nodes.map((n) => ({
      id: n.id,
      type: "concept",
      position: { x: n.pos_x || 0, y: n.pos_y || 0 },
      data: {
        title: n.title,
        domain: n.domain,
        isSelected: n.id === selectedNodeId,
        linkCount: linkCounts.get(n.id) ?? 0,
      },
    }))
  );

  // Sync external node additions/edits/selection while preserving measured sizes & drag state
  useEffect(() => {
    setNodes((prevRfNodes) => {
      const prevMap = new Map(prevRfNodes.map((n) => [n.id, n]));
      return nodes.map((n) => {
        const prev = prevMap.get(n.id);
        const nextData: AtlasNodeData = {
          title: n.title,
          domain: n.domain,
          isSelected: n.id === selectedNodeId,
          linkCount: linkCounts.get(n.id) ?? 0,
        };

        if (prev) {
          return {
            ...prev,
            position: prev.dragging
              ? prev.position
              : { x: n.pos_x || 0, y: n.pos_y || 0 },
            data: nextData,
          };
        }

        return {
          id: n.id,
          type: "concept",
          position: { x: n.pos_x || 0, y: n.pos_y || 0 },
          data: nextData,
        };
      });
    });
  }, [nodes, selectedNodeId, linkCounts, setNodes]);

  const handleConnect = (connection: Connection) => {
    if (
      connection.source &&
      connection.target &&
      connection.source !== connection.target
    ) {
      onCreateEdge(connection.source, connection.target, edgeLabelInput);
    }
  };

  return (
    <div className="relative w-full h-full bg-slate-50">
      {/* Graph Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">연결 라벨:</span>
          <input
            type="text"
            value={edgeLabelInput}
            onChange={(e) => setEdgeLabelInput(e.target.value)}
            placeholder="예: 확장, 원인"
            className="w-24 px-2 py-0.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <span className="hidden sm:inline text-slate-400">
            · 노드 오른쪽 점을 끌어 다른 노드에 연결 / 파란 선 클릭 시 삭제
          </span>
        </div>
      </div>

      <ReactFlow
        defaultNodes={initialNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onNodeDragStop={(_, node) =>
          onMoveNode(
            node.id,
            Math.round(node.position.x),
            Math.round(node.position.y)
          )
        }
        onConnect={handleConnect}
        onEdgeClick={(_, edge) => {
          if (edge.data?.manual && window.confirm("이 연결선을 삭제할까요?")) {
            onDeleteEdge(edge.id);
          }
        }}
        fitView
        fitViewOptions={{ padding: 0.25 }}
      >
        <Background gap={20} size={1} color="#CBD5E1" />
        <Controls />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => getDomainStyle((n.data as AtlasNodeData)?.domain).hex}
        />
      </ReactFlow>
    </div>
  );
}

export function KnowledgeGraph(props: KnowledgeGraphProps) {
  return (
    <ReactFlowProvider>
      <KnowledgeGraphInner {...props} />
    </ReactFlowProvider>
  );
}
