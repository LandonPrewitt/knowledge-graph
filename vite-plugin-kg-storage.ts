import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, Connect } from "vite";
import {
  ConceptsFileSchema,
  LayoutFileSchema,
  LearningPathFileSchema,
  RelationshipsFileSchema,
  SubjectSchema,
  TaxonomyFileSchema,
  type DatasetBundle,
} from "./src/schema/index.ts";

export type GraphSummary = {
  slug: string;
  title: string;
  subtitle?: string;
  source: "demo" | "local";
  groupCount: number;
  conceptCount?: number;
};

const SAFE_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getDataDir(): string {
  return process.env.KG_DATA_DIR
    ? path.resolve(process.env.KG_DATA_DIR)
    : path.join(os.homedir(), ".knowledge-graph");
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function readJsonFile(p: string): Promise<unknown> {
  const raw = await fs.readFile(p, "utf8");
  return JSON.parse(raw);
}

async function readRequestBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

async function scanGraphDir(
  baseDir: string,
  source: "demo" | "local",
): Promise<GraphSummary[]> {
  if (!(await exists(baseDir))) return [];
  const entries = await fs.readdir(baseDir, { withFileTypes: true });
  const results: GraphSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const dir = path.join(baseDir, entry.name);
    const subjectPath = path.join(dir, "subject.json");
    if (!(await exists(subjectPath))) continue;
    try {
      const subject = SubjectSchema.parse(await readJsonFile(subjectPath));
      let conceptCount: number | undefined;
      const conceptsPath = path.join(dir, "concepts.json");
      if (await exists(conceptsPath)) {
        const c = await readJsonFile(conceptsPath);
        if (c && typeof c === "object" && Array.isArray((c as { concepts?: unknown }).concepts)) {
          conceptCount = (c as { concepts: unknown[] }).concepts.length;
        }
      }
      results.push({
        slug: subject.slug,
        title: subject.title,
        subtitle: subject.subtitle,
        source,
        groupCount: subject.groups.length,
        conceptCount,
      });
    } catch {
      // Skip malformed directories in listing; CLI validator reports details
    }
  }
  return results.sort((a, b) => a.title.localeCompare(b.title));
}

async function loadBundleFromDir(dir: string): Promise<DatasetBundle> {
  const subject = SubjectSchema.parse(await readJsonFile(path.join(dir, "subject.json")));
  const concepts = ConceptsFileSchema.parse(await readJsonFile(path.join(dir, "concepts.json")));
  const relationships = RelationshipsFileSchema.parse(
    await readJsonFile(path.join(dir, "relationships.json")),
  );
  const taxonomy = TaxonomyFileSchema.parse(await readJsonFile(path.join(dir, "taxonomy.json")));

  const lpPath = path.join(dir, "learning-path.json");
  const learningPath = (await exists(lpPath))
    ? LearningPathFileSchema.parse(await readJsonFile(lpPath))
    : undefined;

  const layoutPath = path.join(dir, "layout.json");
  const layout = (await exists(layoutPath))
    ? LayoutFileSchema.parse(await readJsonFile(layoutPath))
    : undefined;

  return { subject, concepts, relationships, taxonomy, learningPath, layout };
}

function createMiddleware(repoRoot: string): Connect.NextHandleFunction {
  const demoDir = path.join(repoRoot, "demo");

  return async (req, res, next) => {
    const rawUrl = req.url ?? "";
    if (!rawUrl.startsWith("/api/")) {
      next();
      return;
    }

    const url = new URL(rawUrl, "http://localhost");
    const pathname = url.pathname;
    const dataDir = getDataDir();
    const localGraphsDir = path.join(dataDir, "graphs");
    const stateDir = path.join(dataDir, "state");

    try {
      // GET /api/graphs
      if (req.method === "GET" && pathname === "/api/graphs") {
        const [localGraphs, demoGraphs] = await Promise.all([
          scanGraphDir(localGraphsDir, "local"),
          scanGraphDir(demoDir, "demo"),
        ]);
        const seen = new Set(localGraphs.map((g) => g.slug));
        const combined = [
          ...localGraphs,
          ...demoGraphs.filter((g) => !seen.has(g.slug)),
        ];
        sendJson(res, 200, {
          storageMode: "disk",
          dataDir,
          graphs: combined,
        });
        return;
      }

      // GET /api/graphs/:slug
      const graphMatch = pathname.match(/^\/api\/graphs\/([^/]+)$/);
      if (req.method === "GET" && graphMatch) {
        const slug = decodeURIComponent(graphMatch[1]);
        if (!SAFE_KEY.test(slug)) {
          sendJson(res, 400, { error: "Invalid graph slug" });
          return;
        }
        const localCandidate = path.join(localGraphsDir, slug);
        const demoCandidate = path.join(demoDir, slug);

        if (await exists(path.join(localCandidate, "subject.json"))) {
          const bundle = await loadBundleFromDir(localCandidate);
          sendJson(res, 200, { source: "local", bundle });
          return;
        }
        if (await exists(path.join(demoCandidate, "subject.json"))) {
          const bundle = await loadBundleFromDir(demoCandidate);
          sendJson(res, 200, { source: "demo", bundle });
          return;
        }
        sendJson(res, 404, { error: `Graph "${slug}" not found` });
        return;
      }

      // GET / PUT /api/state/:key
      const stateMatch = pathname.match(/^\/api\/state\/([^/]+)$/);
      if (stateMatch) {
        const key = decodeURIComponent(stateMatch[1]);
        if (!SAFE_KEY.test(key)) {
          sendJson(res, 400, { error: "Invalid state key" });
          return;
        }
        const filePath = path.join(stateDir, `${key}.json`);

        if (req.method === "GET") {
          if (!(await exists(filePath))) {
            sendJson(res, 200, { exists: false, data: null });
            return;
          }
          const data = await readJsonFile(filePath);
          sendJson(res, 200, { exists: true, data });
          return;
        }

        if (req.method === "PUT") {
          const bodyText = await readRequestBody(req);
          const parsed = JSON.parse(bodyText);
          await fs.mkdir(stateDir, { recursive: true });
          await fs.writeFile(filePath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      sendJson(res, 404, { error: "Unknown API endpoint" });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}

export function kgStoragePlugin(): Plugin {
  let root = process.cwd();
  return {
    name: "kg-storage",
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      server.middlewares.use(createMiddleware(root));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMiddleware(root));
    },
  };
}
