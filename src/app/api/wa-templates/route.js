import { readdir, readFile, stat } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { catWaTemplateCandidates } from "@/lib/catCreativeRules";

export const runtime = "nodejs";

const WA_TEMPLATE_DIR = path.resolve(process.cwd(), "public", "ip-assets", "WA模板库");
const CAT_TEMPLATE_DIR = path.join(WA_TEMPLATE_DIR, "Cat-WA模板");
const IMAGE_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function getContentType(filename) {
  return IMAGE_TYPES[path.extname(filename).toLowerCase()] || "";
}

async function listTemplateNames(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && getContentType(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN", { numeric: true }));
}

async function sendTemplateImage(directory, filename) {
  const contentType = getContentType(filename);
  if (!contentType) {
    return NextResponse.json({ error: "Invalid WA template image" }, { status: 400 });
  }

  const image = await readFile(path.join(directory, filename));
  return new NextResponse(image, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": contentType,
    },
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedFile = searchParams.get("file");
  const random = searchParams.get("random");
  const isCat = searchParams.get("role")?.toLowerCase() === "cat";
  const directory = isCat ? CAT_TEMPLATE_DIR : WA_TEMPLATE_DIR;

  try {
    const imageNames = await listTemplateNames(directory);
    if (requestedFile) {
      if (!imageNames.includes(requestedFile)) {
        return NextResponse.json({ error: "Invalid WA template image" }, { status: 400 });
      }
      return await sendTemplateImage(directory, requestedFile);
    }

    if (random) {
      const pool = isCat ? catWaTemplateCandidates(imageNames, searchParams.get("theme")) : imageNames;
      if (!pool.length) {
        return NextResponse.json({ error: "WA template image not found" }, { status: 404 });
      }
      return await sendTemplateImage(directory, pool[Math.floor(Math.random() * pool.length)]);
    }

    const templates = await Promise.all(imageNames.map(async (name) => {
      const fileStat = await stat(path.join(directory, name));
      return {
        name,
        url: `/api/wa-templates?file=${encodeURIComponent(name)}&v=${Math.round(fileStat.mtimeMs)}${isCat ? "&role=Cat" : ""}`,
      };
    }));

    return NextResponse.json({ templates }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    if (requestedFile || random) {
      return NextResponse.json({ error: "WA template image not found" }, { status: 404 });
    }
    return NextResponse.json({ templates: [] }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }
}
