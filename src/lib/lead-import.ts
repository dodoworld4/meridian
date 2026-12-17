import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ImportRow } from "./client-api";

export interface ParsedFile {
  headers: string[];
  rows: Record<string, string>[];
  mapping: Record<string, string | null>;
}

const fields = ["name", "company", "title", "email", "phone", "location", "industry", "companySize", "website", "linkedinUrl"] as const;
const aliases: Record<string, string[]> = {
  name: ["full name", "prospect name", "contact name", "lead name", "name", "person name", "first name", "given name", "firstname", "fullname"],
  lastName: ["last name", "surname", "family name", "lastname"],
  company: ["company name", "company", "organization name", "organization", "account name", "account", "employer", "firm", "business name"],
  title: ["job title", "title", "job position", "position", "role", "designation", "seniority"],
  email: ["work email", "business email", "email address", "email", "e mail", "mail", "work email address"],
  phone: ["phone number", "mobile number", "direct phone", "phone", "mobile", "cell", "contact number"],
  location: ["location", "city", "country", "region", "address", "state"],
  industry: ["industry", "vertical", "sector"],
  companySize: ["company size", "employee count", "employees", "headcount", "size"],
  website: ["company website", "website", "company domain", "domain", "company url", "site"],
  linkedinUrl: ["linkedin url", "linkedin profile", "linkedin", "profile url"],
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function mapColumn(field: string, headers: string[]): string | null {
  for (const alias of aliases[field] || [field]) {
    const match = headers.find(h => normalize(h) === alias);
    if (match) return match;
  }
  return null;
}

// Look for a recognizable header in the first 25 rows, including sheets with a title above it.
function headerIndex(matrix: string[][]): number {
  let best = 0;
  let score = 0;
  matrix.slice(0, 25).forEach((row, i) => {
    const hits = Object.keys(aliases).filter(field => mapColumn(field, row)).length;
    if (hits > score) { best = i; score = hits; }
  });
  return best;
}

function fromMatrix(input: string[][]): ParsedFile {
  const matrix = input.filter(row => row.some(v => v.trim()));
  if (matrix.length < 2) throw new Error("Add a header row and at least one lead below it.");
  const index = headerIndex(matrix);
  const used = new Set<string>();
  const headers = matrix[index].map((v, i) => {
    const base = v.trim().replace(/^\uFEFF/, "") || `Column ${i + 1}`;
    let label = base;
    for (let n = 2; used.has(label) || label === "skip"; n++) label = `${base} (${n})`;
    used.add(label);
    return label;
  });
  const rows = matrix.slice(index + 1).map(values =>
    Object.fromEntries(headers.map((h, i) => [h, (values[i] || "").trim()]))
  ).filter(row => Object.values(row).some(Boolean));
  if (!rows.length) throw new Error("No data rows found below the header row.");
  const mapping = Object.fromEntries(fields.map(field => [field, mapColumn(field, headers)]));
  return { headers, rows, mapping };
}

export function parseLeadText(text: string): Promise<ParsedFile> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
      skipEmptyLines: "greedy",
      delimitersToGuess: [",", "\t", ";", "|"],
      complete: result => {
        try { resolve(fromMatrix(result.data)); }
        catch (err) { reject(err); }
      },
      error: err => reject(new Error(`Could not parse file: ${err.message}`)),
    });
  });
}

export async function parseLeadFile(file: File): Promise<ParsedFile> {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "csv" || ext === "txt" || ext === "tsv") return parseLeadText(await file.text());
  if (ext === "xlsx" || ext === "xls") {
    const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
    for (const name of book.SheetNames) {
      const matrix = XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], { header: 1, defval: "", raw: false });
      if (matrix.filter(row => row.some(v => String(v).trim())).length >= 2) {
        return fromMatrix(matrix.map(row => row.map(v => String(v ?? ""))));
      }
    }
    throw new Error("The spreadsheet has no sheet with a header and data rows.");
  }
  throw new Error("Upload a .csv, .xlsx or .xls file.");
}

export function rowsToImport(rows: Record<string, string>[], mapping: Record<string, string | null>): ImportRow[] {
  const headers = Object.keys(rows[0] || {});
  const last = mapColumn("lastName", headers);
  const first = mapColumn("name", headers);
  const splitName = !!last && !!first && ["first name", "given name", "firstname"].includes(normalize(first)) && mapping.name === first;
  return rows.map(row => {
    const out: ImportRow = {};
    for (const field of fields) {
      const col = mapping[field];
      const value = col ? row[col]?.trim() : "";
      if (value) out[field] = value;
    }
    if (splitName) out.name = [out.name, row[last!]?.trim()].filter(Boolean).join(" ");
    return out;
  });
}
