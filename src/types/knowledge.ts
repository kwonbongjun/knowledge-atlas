export interface KnowledgeNode {
  id: string;
  user_id?: string;
  title: string;
  content: string;
  domain: string;
  pos_x: number;
  pos_y: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeEdge {
  id: string;
  user_id?: string;
  source_id: string;
  target_id: string;
  label: string;
  created_at: string;
}
