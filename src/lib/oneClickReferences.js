import { catReferenceCandidates } from "./ezFamilyRoles.js";
import { catWaDesign } from "./catCreativeRules.js";
import { buildIpSceneExtensionPrompt } from "./ipSceneExtensionRules.js";
import {
  buildEzFamilyTriggerPrompt,
  buildWaDataPosterPrompt,
  buildWaTemplatePrompt,
  chooseWaDataPosterIpRole,
  chooseWaTemplateIpRole,
} from "./oneClickCreationRules.js";

const EZFAMILY_ASSET_URL = "/api/ezfamily";
const EZLOGO_ASSET_URL = "/ip-assets/EZlogo/EZlogo.jpg";
const WA_DATA_TEMPLATE_ASSET_URL = "/api/wa-data-templates";
const WA_DATA_LOCKUP_ASSET_URL = "/api/wa-data-lockup";
const WA_TEMPLATE_ASSET_URL = "/api/wa-templates";
const WA_LOCKUP_ASSET_URL = "/api/wa-lockup";
const WA_SMILE_LOGO_ASSET_URL = "/api/wa-smile-logo";

async function fetchImageAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

const lastEzFamilyReferenceByRole = new Map();

async function fetchEzFamilyReferenceImages(role, text) {
  const url = `${EZFAMILY_ASSET_URL}?role=${encodeURIComponent(role)}`;
  try {
    const res = await fetch(`${url}&all=1`, { cache: "no-store" });
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items.filter((item) => item?.src) : [];
    const candidates = role === "Cat" ? catReferenceCandidates(items, text) : items;
    const preferred = role === "Robot" ? "Robot标准形态" : role.includes("真人版") ? "正视图" : "";
    const previous = lastEzFamilyReferenceByRole.get(role);
    const pool = candidates.length > 1 ? candidates.filter((item) => item.name !== previous) : candidates;
    const picked = (preferred && candidates.find((item) => item.name?.includes(preferred)))
      || (role.includes("真人版") ? candidates[0] : pool[Math.floor(Math.random() * pool.length)]);
    if (picked) {
      // 在等待下载前记录，批量并发时相邻任务也能避开同一素材。
      lastEzFamilyReferenceByRole.set(role, picked.name);
      const image = await fetchImageAsDataUrl(picked.src);
      if (image) return [image];
    }
  } catch {
    // 列表或单图读取失败，再尝试接口的默认选图。
  }
  const image = await fetchImageAsDataUrl(url);
  return image ? [image] : [];
}

function buildEzLogoReferenceInstructions(hasUserReferenceImages = false) {
  if (hasUserReferenceImages) {
    return `- 用户上传的参考图排在前面，是主要的风格、版式、构图、主体数量、材质和画面类型参考；请优先贴近第一张用户参考图的表达方式。
- 后面的 EZlogo 系统参考图只用于说明要替换/生成的品牌符号结构：笑脸弧线、点状元素、整体几何关系和品牌识别必须来自 EZlogo。
- 不要直接复刻用户参考图里的原 logo、字母或符号；应把用户参考图中的视觉语言自然迁移到 EZlogo 上。`;
  }

  return "- 第一张参考图是 EZlogo 的品牌标志结构锚点，必须以它的笑脸弧线、点状元素、整体几何关系和品牌识别为主体。";
}

// 一键创作页面和首页的飞书队列共用相同的选角优先级、参考图顺序和提示词。
export async function prepareOneClickReferences({
  text, waDataPosterRequest, waTemplateRequest, ipSceneRequest, ezFamilyRole,
  hasEzLogoTrigger, hasUserReferenceImages,
}) {
  const request = waDataPosterRequest || waTemplateRequest;
  const chooseRole = waDataPosterRequest ? chooseWaDataPosterIpRole : chooseWaTemplateIpRole;
  const role = request
    ? request.role || ezFamilyRole || chooseRole(request)
    : ipSceneRequest?.role || ezFamilyRole;
  const autoRefImages = [];
  let apiText = text;
  let useWaDataPosterMask = false;
  try {
    if (request) {
      const template = waDataPosterRequest ? WA_DATA_TEMPLATE_ASSET_URL : WA_TEMPLATE_ASSET_URL;
      const lockup = waDataPosterRequest ? WA_DATA_LOCKUP_ASSET_URL : WA_LOCKUP_ASSET_URL;
      const catTemplate = role === "Cat" && !waDataPosterRequest ? `&role=Cat&theme=${catWaDesign(request).template}` : "";
      const templateImage = await fetchImageAsDataUrl(`${template}?random=1${catTemplate}`);
      if (templateImage) autoRefImages.push(templateImage);
      // 不让飞书的场景标签、服装和风格反过来改变文案主题。
      const roleImages = await fetchEzFamilyReferenceImages(role, role === "Cat" ? `${request.headline} ${request.subline}` : text);
      autoRefImages.push(...roleImages);
      // Cat 批量测试使用同款 PNG，避免把 SVG 作为编辑参考图发送给模型。
      const lockupImage = await fetchImageAsDataUrl(role === "Cat" ? `${lockup}?format=png` : lockup);
      if (lockupImage) autoRefImages.push(lockupImage);
      if (role === "Cat" && (!templateImage || !roleImages.length || !lockupImage)) {
        throw new Error("Cat 海报缺少模板、角色参考图或 Logo+OJK 素材");
      }
      if (waDataPosterRequest || role === "Robot") autoRefImages.push(...roleImages);
      if (waDataPosterRequest) {
        apiText = buildWaDataPosterPrompt(request, role);
        useWaDataPosterMask = true;
      } else {
        apiText = buildWaTemplatePrompt(request, role);
        if (Math.random() < 0.28) {
          const smile = await fetchImageAsDataUrl(WA_SMILE_LOGO_ASSET_URL).catch(() => null);
          if (smile) autoRefImages.push(smile);
        }
      }
    } else if (role) {
      if (ipSceneRequest) {
        const scene = await fetchImageAsDataUrl(ipSceneRequest.sceneImageUrl);
        if (scene) autoRefImages.push(scene);
        else if (role === "Cat") throw new Error("未能读取 Cat 办公场景参考图");
      }
      const roleImages = await fetchEzFamilyReferenceImages(role, text);
      if (role === "Cat" && !roleImages.length) throw new Error("未能读取 Cat 角色参考图");
      autoRefImages.push(...roleImages);
      if (ipSceneRequest) {
        for (const logoUrl of ipSceneRequest.logoImageUrls || []) {
          const logoImage = await fetchImageAsDataUrl(logoUrl).catch(() => null);
          if (logoImage) autoRefImages.push(logoImage);
        }
        apiText = buildIpSceneExtensionPrompt(ipSceneRequest);
      } else {
        apiText = buildEzFamilyTriggerPrompt(text, role, { hasUserReferenceImages });
      }
    } else if (hasEzLogoTrigger) {
      const logoImage = await fetchImageAsDataUrl(EZLOGO_ASSET_URL);
      if (logoImage) autoRefImages.push(logoImage);
      apiText = text.replace(/\bezlogo\b/gi, "").replace(/\s+/g, " ").trim();
      apiText = `${apiText || "参考图中的图形标志进行设计。"}

EZlogo trigger instructions:
${buildEzLogoReferenceInstructions(hasUserReferenceImages)}
- “EZlogo”只是系统触发词，不要在画面中生成“EZlogo”文字，也不要把它理解成要生成英文字母“EZ”。`;
    }
  } catch (error) {
    // Cat 素材缺失时不能把模板人物误当成目标角色，也不应无限重试整批。
    if (role === "Cat") {
      return { autoRefImages: [], apiText: text, referenceError: `Cat 素材加载失败，已跳过本张。${error.message}` };
    }
  }
  // Cat 的造型、表情与动作可二创，避免通用编辑提示再次锁死参考图中的主体。
  return { autoRefImages, apiText, useWaDataPosterMask, isCat: role === "Cat" };
}
