// Gera supabase/seed.sql a partir do catálogo em src/lib/catalog.ts (fonte única de verdade).
import fs from "node:fs";
import path from "node:path";
import { DAMAGE_TYPES, PARTS, PHASES } from "../src/lib/catalog";

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const sql = [
  "-- GERADO por `npm run seed:sql`. Não edite à mão: edite src/lib/catalog.ts.",
  "",
  "insert into phases (slug, name, position, color) values",
  PHASES.map((p) => `  (${q(p.slug)}, ${q(p.name)}, ${p.position}, ${q(p.color)})`).join(",\n"),
  "on conflict (slug) do update set name = excluded.name, position = excluded.position, color = excluded.color;",
  "",
  "insert into vehicle_parts (code, name, zone, grp) values",
  PARTS.map((p) => `  (${q(p.code)}, ${q(p.name)}, ${q(p.zone)}, ${q(p.group)})`).join(",\n"),
  "on conflict (code) do update set name = excluded.name, zone = excluded.zone, grp = excluded.grp;",
  "",
  "insert into damage_types (code, name, description, default_action) values",
  DAMAGE_TYPES.map((d) => `  (${q(d.code)}, ${q(d.name)}, ${q(d.description)}, ${q(d.default_action)})`).join(",\n"),
  "on conflict (code) do update set name = excluded.name, description = excluded.description, default_action = excluded.default_action;",
  "",
].join("\n");

const out = path.join(process.cwd(), "supabase", "seed.sql");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, sql);
console.log(`seed.sql gerado: ${PHASES.length} fases, ${PARTS.length} peças, ${DAMAGE_TYPES.length} tipos de avaria.`);
