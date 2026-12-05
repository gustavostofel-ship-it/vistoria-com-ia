export type Phase = { slug: string; name: string; position: number; color: string };

export type InspectionCard = {
  id: string;
  plate: string | null;
  brand: string | null;
  model: string | null;
  phase: string;
  status: "pending" | "analyzing" | "done" | "error";
  has_damage: boolean | null;
  overall_severity: string | null;
  needs_review: boolean;
  safety_risk: boolean;
  divergence: boolean;
  decision: string | null;
  thumb: string | null;
  damage_count: number;
  photo_count: number;
  created_at: string;
};

export type BoardData = { phases: Phase[]; inspections: InspectionCard[] };

export type Damage = {
  id: string;
  part_code: string;
  damage_type: string;
  severity: string;
  depth: string | null;
  extent: string | null;
  description: string | null;
  photo_index: number;
  confidence: number | null;
  repair_action: string | null;
  source?: "ia" | "humano";
  vehicle_parts: { name: string } | null;
  damage_types: { name: string } | null;
};

export type InspectionDetail = {
  id: string;
  plate: string | null;
  brand: string | null;
  model: string | null;
  color: string | null;
  body_type: string | null;
  phase: string;
  status: string;
  has_damage: boolean | null;
  overall_severity: string | null;
  summary: string | null;
  confidence: number | null;
  needs_review: boolean;
  safety_risk: boolean;
  route_reason: string | null;
  declared_severity: string | null;
  divergence: boolean;
  decision: string | null;
  decision_note: string | null;
  error: string | null;
  validation_status?: "confirmada" | "corrigida" | null;
  validated_at?: string | null;
  correction_notes?: string[] | null;
  ai_raw: { partes_nao_visiveis?: string[]; qualidade_fotos?: { adequada: boolean; problemas: string[] } } | null;
  inspection_damages: Damage[];
  photos: { url: string; position: number }[];
};
