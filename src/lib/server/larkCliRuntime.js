import { spawn } from "child_process";
import path from "path";

export const LARK_CLI = process.env.LARK_CLI_PATH
  || path.join(process.cwd(), "node_modules", ".bin", process.platform === "win32" ? "lark-cli.cmd" : "lark-cli");

export const LARK_IDENTITY = process.env.FEISHU_LARK_AS || (process.env.FEISHU_APP_ID ? "bot" : "user");

let configurePromise = null;

function runProcess(args, { input = "" } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(LARK_CLI, args, {
      cwd: process.cwd(),
      shell: process.platform === "win32",
      windowsHide: true,
    });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(Buffer.from(chunk)));
    child.stderr.on("data", (chunk) => stderr.push(Buffer.from(chunk)));
    child.on("error", reject);
    child.on("close", (code) => {
      const result = {
        stdout: Buffer.concat(stdout),
        stderr: Buffer.concat(stderr),
      };
      if (code === 0) {
        resolve(result);
        return;
      }
      const error = new Error(`lark-cli exited with code ${code}`);
      error.stdout = result.stdout;
      error.stderr = result.stderr;
      reject(error);
    });
    if (input) child.stdin.write(input);
    child.stdin.end();
  });
}

function getLarkCliErrorMessage(error, fallback = "飞书 CLI 执行失败") {
  const output = Buffer.from(error?.stdout || error?.stderr || "").toString("utf8").trim();
  let parsed = null;
  try {
    parsed = output ? JSON.parse(output) : null;
  } catch {
    parsed = null;
  }
  return parsed?.error?.message || parsed?.msg || output || error?.message || fallback;
}

async function ensureLarkCliConfigured() {
  const appId = String(process.env.FEISHU_APP_ID || "").trim();
  const appSecret = String(process.env.FEISHU_APP_SECRET || "").trim();
  if (!appId || !appSecret) return;
  if (!configurePromise) {
    configurePromise = runProcess([
      "config",
      "init",
      "--app-id",
      appId,
      "--app-secret-stdin",
      "--brand",
      "feishu",
      "--force-init",
    ], { input: `${appSecret}\n` });
  }
  try {
    await configurePromise;
  } catch (error) {
    configurePromise = null;
    throw new Error(getLarkCliErrorMessage(error, "飞书 CLI 初始化失败"));
  }
}

export async function runLarkCliJson(args) {
  await ensureLarkCliConfigured();
  try {
    const { stdout } = await runProcess(args);
    const text = Buffer.from(stdout || "").toString("utf8").trim();
    return text ? JSON.parse(text) : {};
  } catch (error) {
    const msg = getLarkCliErrorMessage(error);
    const stderr = Buffer.from(error?.stderr || "").toString("utf8").trim();
    const stdout = Buffer.from(error?.stdout || "").toString("utf8").trim();
    console.error('[larkCli] failed:', msg, '| stderr:', stderr.slice(0, 200), '| stdout:', stdout.slice(0, 200), '| args:', JSON.stringify(args.slice(0, 5)));
    throw new Error(msg);
  }
}

export async function ensureLarkCliReady() {
  await ensureLarkCliConfigured();
}

const RECORD_LIST_PAGE_SIZE = 200;
const RECORD_LIST_MAX_PAGES = 50;

/**
 * 分页拉取飞书多维表格记录，突破 lark-cli 单次 --limit 最大 200 的限制。
 */
export async function listBitableRecords({
  baseToken,
  tableId,
  viewId = "",
  startOffset = 0,
  maxRecords = Infinity,
  pageSize = RECORD_LIST_PAGE_SIZE,
} = {}) {
  const safeStartOffset = Math.max(Number(startOffset) || 0, 0);
  const safePageSize = Math.min(Math.max(Math.floor(Number(pageSize) || RECORD_LIST_PAGE_SIZE), 1), RECORD_LIST_PAGE_SIZE);
  const targetCount = Number.isFinite(maxRecords) && maxRecords > 0
    ? Math.floor(maxRecords)
    : Infinity;

  let fields = [];
  let fieldIds = [];
  const rows = [];
  const recordIds = [];
  let offset = safeStartOffset;

  for (let page = 0; page < RECORD_LIST_MAX_PAGES; page += 1) {
    const remaining = Number.isFinite(targetCount) ? targetCount - rows.length : safePageSize;
    if (remaining <= 0) break;
    const pageLimit = Math.min(safePageSize, remaining);

    const data = await runLarkCliJson([
      "base", "+record-list",
      "--base-token", baseToken,
      "--table-id", tableId,
      ...(viewId ? ["--view-id", viewId] : []),
      "--as", LARK_IDENTITY,
      "--offset", String(offset),
      "--limit", String(pageLimit),
      "--format", "json",
    ]);
    if (!data?.ok) {
      throw new Error(data?.error?.message || "读取飞书表格失败");
    }

    const payload = data.data || {};
    if (fields.length === 0 && Array.isArray(payload.fields)) {
      fields = payload.fields;
    }
    if (fieldIds.length === 0 && Array.isArray(payload.field_id_list)) {
      fieldIds = payload.field_id_list;
    }

    const pageRows = Array.isArray(payload.data) ? payload.data : [];
    const pageIds = Array.isArray(payload.record_id_list) ? payload.record_id_list : [];
    rows.push(...pageRows);
    recordIds.push(...pageIds);
    offset += pageRows.length;

    if (!payload.has_more || pageRows.length === 0) break;
  }

  return {
    fields,
    fieldIds,
    rows,
    recordIds,
    startOffset: safeStartOffset,
  };
}
