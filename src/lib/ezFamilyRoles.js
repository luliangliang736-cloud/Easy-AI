// Boy 真人版沿用 Boy 的角色分类，仅作为独立素材变体。
export const EZFAMILY_ROLES = ["Boy", "Girl", "Robot", "Cat"];
export const ROBOT_OUTFIT = "仅使用库里的Robot标准形态：标准绿色主体机身、黑色屏幕脸、银白机械臂/脚部；最多只改变姿势/朝向/手势，不改变服饰、颜色、机身或屏幕脸";
export const CAT_OUTFIT = "根据文案设计适合猫咪体型的新穿搭，搭配生动的表情和动作";
export const CAT_IDENTITY = "EasyFamily Cat 是一组富有表现力的拟人猫咪。参考图库中的猫咪气质、写实毛发和自然头身比例，可以重新设计毛色、花纹和体态。保留猫耳、胡须、鼻口和猫爪的真实结构，避免人脸、人类五指、猫耳人、多余肢体或尾巴。用户指定猫种、花色或要求保留某只猫时，以该要求为准。";

export function normalizeEzFamilyRole(value) {
  const text = String(value || "").trim();
  if (/^boy真人版$/i.test(text)) return "Boy真人版";
  return EZFAMILY_ROLES.find((role) => role.toLowerCase() === text.toLowerCase()) || text;
}

// 飞书只改“人物”时，旧角色的系统默认说明可能仍在服装列。自定义服装继续优先。
export function resolveWaOutfit(role, outfit, fallback = "") {
  if (role === "Robot") return ROBOT_OUTFIT;
  const requested = String(outfit || "").trim();
  if (requested && requested !== ROBOT_OUTFIT && requested !== CAT_OUTFIT) return requested;
  return role === "Cat" ? CAT_OUTFIT : fallback;
}

// 中英文可紧邻角色名，但不把 application、catalog 等单词中的 cat 当作 IP。
export function detectEzFamilyTrigger(promptText) {
  const text = String(promptText || "");
  const match = text.match(/(?:^|[^a-z0-9])(boy|girl|robot|cat)(?=$|[^a-z0-9])/i);
  if (!match) return null;
  const role = normalizeEzFamilyRole(match[1]);
  return role === "Boy" && text.includes("真人版") ? "Boy真人版" : role;
}

export function prefersCat(text) {
  return /(?:^|[^a-z0-9])cat(?=$|[^a-z0-9])|kucing|猫咪|萌宠|惊喜|礼物|奖励|返现|圣诞|\b(?:ktp|bonus|kejutan|hadiah|cashback|natal|christmas)\b/i.test(text);
}

// 数字对应 public/ip-assets/EZfamily/Cat/cat (N).png，新增的普通素材也可直接参加轮换。
const CHRISTMAS_CATS = [2, 4, 6, 8, 10];
const CAT_SCENES = [
  [/\b(?:otp|pin|penipuan|palsu|waspada)\b|反诈|防骗|诈骗|验证码/i, [23]],
  [/\bktp\b|身份证/i, [3]],
  [/\bvip\b|gold|member|会员|权益/i, [17, 18]],
  [/倒计时|限时|时间|时钟|menit|waktu|\bjam\b|segera|jatuh tempo|pengingat|到期|还款提醒/i, [16]],
  [/手机|下载|download|\bapp\b|aplikasi/i, [12]],
  [/印尼制服|公务员/i, [14]],
  [/办公|职业|商务|西装|制服|office|meeting|workspace/i, [7, 14, 21]],
  [/放大镜|检查|查询|cek\b/i, [23]],
  [/惊喜|惊讶|震惊|kejutan|surprise/i, [13, 24]],
  [/庆祝|开心|恭喜|selamat|hadiah|bonus/i, [5, 22]],
  [/喇叭|通知|公告|pengumuman/i, [1]],
];

export function catReferenceCandidates(items, text = "") {
  const id = (item) => Number(String(item.name ?? item).match(/^cat\s*\((\d+)\)\.png$/i)?.[1]);
  const christmas = /圣诞|christmas|\bnatal\b|\bxmas\b/i.test(text);
  const preferred = christmas
    ? (/\bktp\b|身份证/i.test(text) ? [2] : CHRISTMAS_CATS)
    : CAT_SCENES.find(([pattern]) => pattern.test(text))?.[1];
  const matches = preferred && items.filter((item) => preferred.includes(id(item)));
  if (matches?.length) return matches;
  const regular = items.filter((item) => !CHRISTMAS_CATS.includes(id(item)));
  const neutral = regular.filter((item) => ![3, 12, 17, 18].includes(id(item)));
  return neutral.length ? neutral : regular;
}
