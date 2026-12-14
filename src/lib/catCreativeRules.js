import { CAT_OUTFIT, resolveWaOutfit } from "./ezFamilyRoles.js";

// 服装和神态分别抽取，避免把一张图库照片绑定成唯一的造型。
const CAT_LOOKS = {
  vip: {
    outfits: ["墨绿丝绒短马甲配小金扣", "藏蓝翻领短披肩配细滚边", "奶油色衬衫领配小领结"],
    gestures: ["自信地微眯眼睛，微微抬起下巴", "单眼轻眨，举起一只前爪致意", "神情愉悦，挺胸侧身看向观众"],
  },
  guide: {
    outfits: ["浅蓝小翻领配细领带", "卡其色短款工装背心", "薄荷色针织小开衫配白领"],
    gestures: ["好奇地歪头，耳朵微微前倾", "目光专注，一只前爪自然指引", "轻轻眯眼微笑，前爪托起道具"],
  },
  urgent: {
    outfits: ["撞色运动短背心", "短款轻便飞行夹克", "斜纹小领巾配贴身针织背心"],
    gestures: ["眼睛睁圆、双耳竖起，身体微微前倾", "神情机灵，抬起一只前爪提醒", "瞳孔放大，惊喜地探出头"],
  },
  festive: {
    outfits: ["露出双耳的红色短披肩", "松绿色针织小围脖配星星饰扣", "红白拼色绒边小马甲"],
    gestures: ["欢快地眯眼，抬爪打招呼", "兴奋地张开双爪，耳朵竖起", "歪头看向观众，嘴角自然上扬"],
  },
  playful: {
    outfits: ["小格纹三角巾", "亮色短款棒球外套", "条纹针织坎肩配小圆领", "牛仔短背心配彩色领巾"],
    gestures: ["开心地半眯眼，举爪欢呼", "圆眼微张、嘴巴轻启，露出惊喜神情", "俏皮地眨眼，前爪轻轻招手", "好奇地侧头，前爪贴近脸颊"],
  },
};

export function catTheme(text = "") {
  if (/圣诞|christmas|\bnatal\b|\bxmas\b/i.test(text)) return "festive";
  if (/\bktp\b|身份证/i.test(text)) return "ktp";
  if (/\bvip\b|gold|member|会员|权益/i.test(text)) return "vip";
  if (/倒计时|限时|提醒|时间|时钟|menit|waktu|\bjam\b|segera|peringatan/i.test(text)) return "urgent";
  if (/办公|职业|商务|office|meeting|workspace|查询|信用|skor|检查/i.test(text)) return "guide";
  return "playful";
}

function pick(options) {
  return options[Math.floor(Math.random() * options.length)];
}

// WA 的模板、穿搭、神态和道具共用同一份主副文案判断。明确的业务主题优先于“立即、查看”等通用词。
const WA_CAT_DESIGNS = [
  {
    match: /\b(?:palsu|penipuan)\b|假冒|仿冒|冒充/i,
    template: "guide", style: "青绿与象牙白，放大镜光斑，突出辨别假冒信息的安全提示",
    outfits: ["墨绿工装短马甲配浅色包边", "橄榄绿侦探小披肩"],
    gestures: ["眯眼仔细辨认，前爪扶住放大镜", "警觉地竖耳，从放大镜旁探头"],
    prop: "一把小放大镜",
  },
  {
    match: /\b(?:otp|pin|waspada|kode verifikasi)\b|反诈|防骗|诈骗|验证码/i,
    template: "guide", style: "深蓝与警示黄，聚光照亮安全提示，清晰醒目",
    outfits: ["藏蓝侦探短披肩配黄铜扣", "深蓝巡查小马甲配黄边"],
    gestures: ["竖起双耳认真注视，抬起前爪示意停下", "警觉地睁圆双眼，前爪护在胸前"],
    prop: "一枚带锁的无字盾牌",
  },
  {
    match: /\b(?:natal|christmas|xmas)\b|圣诞/i,
    template: "festive", style: "圣诞松绿与莓果红，柔和灯串与暖金光点，温暖欢快",
    prop: "一个系丝带的小礼盒",
  },
  {
    match: /\bktp\b|身份证/i,
    template: "ktp", style: "浅蓝与白色，证件轮廓和圆角信息区，亲切易懂",
    outfits: ["浅蓝小翻领配格纹领结", "天蓝针织短背心配白领"],
    gestures: ["好奇地歪头，双爪托住证件", "微笑看向观众，用一只前爪指向证件"],
    prop: "猫爪中的一张简化 KTP 卡片，只用图标示意，不出现个人信息或额外文字",
  },
  {
    match: /jatuh tempo|tagihan|pengingat|到期|还款提醒|账单/i,
    template: "urgent", style: "海军蓝与琥珀橙，环形时钟刻度，突出还款时间提醒",
    gestures: ["双耳竖起，认真地指向闹钟", "稍微探身，一只前爪扶着闹钟提醒观众"],
    prop: "一只小闹钟",
  },
  {
    match: /sekolah|semester|pendidikan|kuliah|学费|开学|教育/i,
    template: "guide", style: "米白纸张与酒红格纹，校园手账细节，温暖安静",
    outfits: ["酒红色学院风针织坎肩", "藏蓝学院小马甲配格纹领结"],
    gestures: ["专注地低头看书，前爪轻按书页", "竖耳微笑，抬爪指引观众看向标题"],
    prop: "一本无字笔记本",
  },
  {
    match: /liburan|perjalanan|wisata|tiket|旅行|出行|度假/i,
    template: "playful", style: "晴空蓝与沙色，旅行明信片边框，轻快明亮",
    outfits: ["海蓝水手领配红色三角巾", "卡其旅行短背心配蓝色小领巾"],
    gestures: ["眯眼开怀笑，迎风抬爪挥手", "好奇地探头，竖起双耳望向远处"],
    prop: "一件小巧的旅行箱",
  },
  {
    match: /\b(?:vip|gold|member|membership|membermu)\b|会员|专属权益/i,
    template: "vip", style: "墨绿与香槟金，细金边和柔光，突出会员礼遇感",
    prop: "一张无字金色权益卡",
  },
  {
    match: /\b(?:skor\w*|slik|credit score)\b|信用分|信用修复/i,
    template: "guide", style: "蓝白信用分信息卡，仪表刻度与清晰层级，专业可信",
    prop: "无具体分值的小型仪表盘",
  },
  {
    match: /cashback|bonus|hadiah|返现|奖励|礼物/i,
    template: "playful", style: "暖金与珊瑚红，丝带弧线与柔光，烘托收获惊喜的情绪",
    prop: "一个无字小礼盒，不额外承诺奖励金额",
  },
  {
    match: /kupon|voucher|diskon|potongan|promo|优惠|折扣/i,
    template: "playful", style: "杏黄与紫罗兰，优惠票根弧边与轻盈纸张层次，突出惊喜感",
    outfits: ["紫罗兰小领结配奶白短背心", "杏黄色短款棒球衫配撞色滚边"],
    gestures: ["惊喜地睁圆眼睛，抬爪展示优惠券", "俏皮地眨眼，双爪捧起票券"],
    prop: "一张无字优惠券，不添加折扣数字",
  },
  {
    match: /bunga|tarif|利率|利息/i,
    template: "guide", style: "湖蓝与浅灰，清晰利率信息排版，利落细线与柔和投影",
    prop: "一张无字利率信息卡，不添加利率数字",
  },
  {
    match: /gaji|pengeluaran|anggaran|发薪|工资|开销|记账/i,
    template: "guide", style: "燕麦色与暖橘，生活记账氛围，柔和日光与亚麻纹理",
    outfits: ["焦糖色灯芯绒短马甲", "燕麦色针织坎肩配橄榄绿领巾"],
    gestures: ["若有所思地低头，爪尖轻触零钱包", "温和地看向观众，前爪托住零钱包"],
    prop: "一个小零钱包",
  },
  {
    match: /cicilan|angsuran|tenor|分期|还款计划/i,
    template: "guide", style: "浅蓝与暖白，分段日历卡片和清晰层级，突出分期安排",
    outfits: ["蓝灰色软呢短背心", "白色小翻领配浅蓝针织围脖"],
    prop: "一页无具体日期的日历",
  },
  {
    match: /limit|plafon|额度/i,
    template: "guide", style: "薄荷绿与奶油白，通透圆弧和额度信息卡，明亮易读",
    outfits: ["薄荷绿针织马甲配白翻领", "浅绿短款开衫配小圆领"],
    prop: "一张无字额度卡，不增加金额或额度状态",
  },
  {
    match: /dokumen|verifikasi|konfirmasi|daftar|pengajuan|pinjaman pertama|上传材料|认证|注册|首次申请/i,
    template: "guide", style: "浅蓝与象牙白，圆角流程卡和简洁指引，亲切有序",
    prop: "一张带勾选图标的无字清单",
  },
  {
    match: /menit|kilat|cepat|segera|batas waktu|hari ini|\bjam\b|倒计时|限时|极速|提醒|时钟/i,
    template: "urgent", style: "深蓝与亮橙，短促速度线与环形刻度，突出时间感",
    prop: "一只小秒表",
  },
];

export function catWaDesign({ headline = "", subline = "" } = {}) {
  const copy = [headline, subline].join(" ").replace(/[【】「」《》[\]]/g, "").replace(/\s+/g, " ");
  const design = WA_CAT_DESIGNS.find(({ match }) => match.test(copy)) || {
    template: "playful", style: "柔和双色背景，围绕主副文案的实际含义设计氛围，不添加无关营销主题",
    prop: "与主副文案直接相关的一件无字小道具，含义不明确时只用简洁几何点缀",
  };
  return { ...CAT_LOOKS[design.template === "ktp" ? "guide" : design.template], ...design };
}

export function resolveCatWaFields({ headline, subline, outfit, style } = {}) {
  const requestedOutfit = String(outfit || "").trim();
  const requestedStyle = String(style || "").trim();
  const design = catWaDesign({ headline, subline });
  return {
    outfit: requestedOutfit ? resolveWaOutfit("Cat", requestedOutfit) : pick(design.outfits),
    style: requestedStyle || design.style,
  };
}

export function buildCatVariation({ text = "", outfit = "", expression = "", pose = "", direction = "", keepOriginal = false, design } = {}) {
  const theme = catTheme(text);
  const looks = design || CAT_LOOKS[theme === "ktp" ? "guide" : theme];
  const customOutfit = outfit && outfit !== CAT_OUTFIT ? outfit : "";
  const instructions = [
    keepOriginal
      ? "保留原版时只调整明确要求变化的部分，其余穿搭、表情和动作保持原样。"
      : "请二创猫咪造型。除用户明确要求保留的部分，主动变化穿搭、表情和姿势，避免照搬参考图或直接贴图。",
    "按猫咪的短颈、圆胸和前腿比例裁剪服装。人类职业装提取领口、面料和配色，改成适合猫咪的小马甲、短披肩或领饰。露出猫耳、胡须和前爪，不套人形躯干或长袖手套。",
  ];
  if (direction) instructions.push(`猫咪造型要求为「${direction}」，仅用于角色设计，不作为海报文案。`);
  if (customOutfit) instructions.push(`指定穿搭或造型要求为「${customOutfit}」，优先按要求为猫咪适配。`);
  else if (!keepOriginal && !/穿着|穿上|身穿|穿一|戴着|不穿|不换装|服装不变|保留.*穿搭/.test(text)) {
    instructions.push(`未指定穿搭时，本次建议穿戴${pick(looks.outfits)}。`);
  }
  if (expression) instructions.push(`指定表情为「${expression}」。`);
  if (pose) instructions.push(`指定动作为「${pose}」。`);
  if (!expression && !pose && !keepOriginal && !/眨眼|眯眼|微笑|大笑|比心|抬爪|举爪|表情不变|姿势不变/.test(text)) {
    instructions.push(`未指定神态或动作时，建议${pick(looks.gestures)}。利用眼神、耳位、鼻口和前爪表达情绪，动作与道具自然配合。`);
  }
  return instructions.join("\n- ");
}

// Cat 横版库中 261207 是圣诞组。22、25 为左猫右文案，不进入普通 WA 的左文右图自动选图。
export function catWaTemplateCandidates(names, theme) {
  const compatible = names.filter((name) => !/^261127 .*Banner (22|25)\./i.test(name));
  const seasonal = compatible.filter((name) => name.startsWith("261207 "));
  const regular = compatible.filter((name) => !name.startsWith("261207 "));
  if (theme === "festive" && seasonal.length) return seasonal;
  const preference = {
    vip: /^261119 .*Banner 5\./i,
    ktp: /^261123 .*Banner 15\./i,
    guide: /^(261123 .*Banner (9|13)|261125 .*Banner (15|16|17))\./i,
    urgent: /^(261123 .*Banner (11|12)|261127 .*Banner 23)\./i,
  }[theme];
  const matches = preference instanceof RegExp ? regular.filter((name) => preference.test(name)) : [];
  return matches.length ? matches : regular;
}
