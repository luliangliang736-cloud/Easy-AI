import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { buildCatVariation, catTheme, catWaDesign, catWaTemplateCandidates, resolveCatWaFields } from "../src/lib/catCreativeRules.js";
import { CAT_OUTFIT, ROBOT_OUTFIT, catReferenceCandidates, resolveWaOutfit } from "../src/lib/ezFamilyRoles.js";
import { catTableIntent, detectFeishuWaCommand } from "../src/lib/feishuWaIntent.js";
import { buildIpSceneExtensionPrompt, detectIpSceneExtension } from "../src/lib/ipSceneExtensionRules.js";
import {
  buildEzFamilyTriggerPrompt, buildWaTemplatePrompt, buildWaDataPosterPrompt,
  chooseWaTemplateIpRole, chooseWaDataPosterIpRole, detectEzFamilyTrigger,
  parseBatchWaTemplatePrompts, parseWaTemplateRequest, parseWaDataPosterRequest,
} from "../src/lib/oneClickCreationRules.js";
import { prepareOneClickReferences } from "../src/lib/oneClickReferences.js";

test("中英文角色边界和原有角色", () => {
  for (const text of ["Cat", "CAT换装", "设计一张cat海报"]) assert.equal(detectEzFamilyTrigger(text), "Cat");
  for (const word of ["catalog", "application", "cat2", "vacation"]) assert.equal(detectEzFamilyTrigger(word), null);
  for (const role of ["Boy", "Boy真人版", "Girl", "Robot"]) assert.equal(detectEzFamilyTrigger(role), role);
  assert.match(buildEzFamilyTriggerPrompt("Cat换装", "Cat"), /猫爪/);
});

test("单张和数据版自动选角一致，指定人物覆盖文案主题", () => {
  for (const choose of [chooseWaTemplateIpRole, chooseWaDataPosterIpRole]) {
    for (const [headline, role] of [["Promo", "Boy"], ["VIP", "Girl"], ["5 menit", "Robot"], ["Hanya KTP", "Cat"], ["Bonus cashback", "Cat"]]) {
      assert.equal(choose({ headline }), role);
    }
    assert.equal(choose({ role: "Robot", headline: "Bonus" }), "Robot");
    assert.equal(choose({ role: "cAt", headline: "VIP" }), "Cat");
    const neutral = Array.from({ length: 40 }, (_, i) => choose({ headline: `Halo ${i}` }));
    assert.ok(neutral.includes("Cat"));
    assert.ok(neutral.includes("Girl") && neutral.includes("Boy"));
  }
});

test("两种 WA 模板保留 VIP 文案，服装、表情与动作不会混进文案", () => {
  const text = "主标题：VIP: Gold\n副标题：Kartu VIP\nIP：cAt\n服装：蓝色西装\n表情：俏皮眨眼\n动作：抬右爪";
  for (const [request, build] of [
    [parseWaTemplateRequest(text), buildWaTemplatePrompt],
    [parseWaDataPosterRequest("WA数据版海报\n" + text), buildWaDataPosterPrompt],
  ]) {
    assert.equal(request.headline, "VIP: Gold");
    assert.equal(request.subline, "Kartu VIP");
    assert.equal(request.role, "Cat");
    assert.equal(request.outfitStyle, "蓝色西装");
    assert.equal(request.expression, "俏皮眨眼");
    assert.equal(request.pose, "抬右爪");
    const prompt = build(request, request.role);
    assert.match(prompt, /猫爪/);
    assert.match(prompt, /蓝色西装/);
    assert.match(prompt, /俏皮眨眼/);
    assert.match(prompt, /抬右爪/);
    assert.doesNotMatch(prompt, /本次建议穿戴|未指定神态|唯一 Cat 身份/);
    assert.doesNotMatch(prompt, /发型轮廓|肤色|3 个以上相关特征/);
  }
  const batch = parseBatchWaTemplatePrompts(`第1张\n${text}\n第2张\n${text.replace("cAt", "Girl")}`);
  assert.deepEqual(batch.map((item) => item.request.role), ["Cat", "Girl"]);
});

test("穿搭和神态可独立变化，明确要求保持原版时停止随机搭配", (t) => {
  const random = t.mock.method(Math, "random", () => 0);
  const a = buildCatVariation({ text: "VIP" });
  random.mock.mockImplementation(() => 0.99);
  const b = buildCatVariation({ text: "VIP" });
  assert.notEqual(a.match(/本次建议穿戴.+/)[0], b.match(/本次建议穿戴.+/)[0]);
  assert.notEqual(a.match(/未指定神态.+/)[0], b.match(/未指定神态.+/)[0]);
  assert.doesNotMatch(buildCatVariation({ keepOriginal: true }), /本次建议穿戴|未指定神态/);
  const request = parseWaTemplateRequest("让 Cat 穿上小斗篷眨眼\n主标题：Halo\n副标题：Ayo");
  const prompt = buildWaTemplatePrompt(request, "Cat");
  assert.match(prompt, /小斗篷眨眼/);
  assert.doesNotMatch(prompt, /本次建议穿戴|未指定神态/);
});

test("Cat 专属 WA 模板遵循左文右图，圣诞组仅在节日启用", () => {
  const names = readdirSync(new URL("../public/ip-assets/WA模板库/Cat-WA模板/", import.meta.url));
  const getTemplates = (text) => catWaTemplateCandidates(names, catTheme(text));
  const everyday = getTemplates("Hello");
  const holiday = getTemplates("Selamat Natal");
  assert.ok(everyday.length && holiday.length);
  assert.ok(holiday.every((name) => name.startsWith("261207 ") && !everyday.includes(name)));
  assert.ok(everyday.every((name) => !/^261127 .*Banner (22|25)\./.test(name)));
  assert.match(getTemplates("Hanya KTP")[0], /261123 .*Banner 15/);
  assert.match(getTemplates("VIP")[0], /261119 .*Banner 5/);
});

test("Cat 素材按主题选择，日常任务避开圣诞装", () => {
  const files = readdirSync(new URL("../public/ip-assets/EZfamily/Cat/", import.meta.url)).map((name) => ({ name }));
  const candidates = (text) => catReferenceCandidates(files, text).map((item) => item.name);
  assert.deepEqual(candidates("Hanya KTP"), ["cat (3).png"]);
  assert.deepEqual(candidates("VIP").sort(), ["cat (17).png", "cat (18).png"]);
  assert.deepEqual(candidates("倒计时"), ["cat (16).png"]);
  const regular = candidates("日常");
  const holiday = candidates("Selamat Natal");
  assert.ok(regular.length && holiday.length);
  assert.ok(holiday.every((name) => !regular.includes(name)));
});

test("换角后忽略旧 IP 的自动服装说明，保留 Cat 的自定义穿搭", () => {
  assert.equal(resolveWaOutfit("Cat", ROBOT_OUTFIT), CAT_OUTFIT);
  assert.equal(resolveWaOutfit("Cat", "蓝色西装"), "蓝色西装");
  assert.equal(resolveWaOutfit("Robot", CAT_OUTFIT), ROBOT_OUTFIT);
  assert.equal(resolveWaOutfit("Boy", CAT_OUTFIT, "客服制服"), "客服制服");
});

test("Cat 按当前主副文案分别补空，服装与风格可以各自指定", () => {
  const copy = { headline: "Info Akun", subline: "Rahasiakan 【Kode OTP】!", scene: "VIP 圣诞 发薪日" };
  const outfit = "湖蓝小披肩 表情：眯眼 动作：抬爪";
  const style = "淡紫色渐变，居中排版，星点装饰";
  for (const manual of [{}, { outfit }, { style }, { outfit, style }]) {
    const result = resolveCatWaFields({ ...copy, ...manual });
    if (manual.outfit) assert.equal(result.outfit, outfit);
    else assert.match(result.outfit, /侦探|巡查/);
    if (manual.style) assert.equal(result.style, style);
    else assert.match(result.style, /安全提示/);
    assert.deepEqual(resolveCatWaFields({ ...copy, ...result }), result);
  }
});

test("同一主标题搭配不同副文案，Cat 的穿搭、风格与道具跟随实际主题", () => {
  const cases = [
    ["Cek 【Limit】mu sekarang!", /薄荷绿|浅绿/, /额度/, /额度卡/],
    ["Siapkan KTP sebelum mendaftar.", /蓝/, /证件/, /KTP/],
    ["Kapan jatuh tempo?", /背心|夹克/, /时间提醒/, /闹钟/],
    ["Biaya sekolah semester ini", /学院/, /校园/, /笔记本/],
    ["Mau liburan?", /水手|旅行/, /旅行/, /旅行箱/],
    ["Cek kuponmu di aplikasi", /领结|棒球衫/, /票根/, /优惠券/],
    ["Selamat Natal!", /披肩|围脖|绒边/, /圣诞/, /礼盒/],
  ];
  for (const [subline, clothing, visual, prop] of cases) {
    const copy = { headline: "Yuk, cek!", subline };
    const { outfit, style } = resolveCatWaFields(copy);
    assert.match(outfit, clothing);
    assert.match(style, visual);
    assert.match(catWaDesign(copy).prop, prop);
    assert.doesNotMatch(style, /发薪日前救急|快速到账|会员礼遇/);
  }
  assert.match(resolveCatWaFields({ headline: "Kapan Jatuh Tempo?", subline: "Cek di aplikasi" }).style, /时间提醒/);
  assert.doesNotMatch(resolveCatWaFields({ headline: "Halo", subline: "Yuk!" }).style, /优惠券|发薪日|会员|圣诞/);
});

test("普通与数据版都保留人工风格全文，空白风格跟随文案，不跟随场景标签或服装", () => {
  const text = "场景类型：VIP 圣诞节\n主标题：Halo\n副标题：Awas Akun Palsu!\n人物：Cat\n服装：浅紫渐变小马甲";
  const style = "海蓝渐变，标题居中，小面积暖橙光";
  for (const build of [buildWaTemplatePrompt, buildWaDataPosterPrompt]) {
    const request = parseWaTemplateRequest(text);
    assert.equal(request.visualStyle, "");
    const auto = build(request, "Cat");
    assert.match(auto, /浅紫渐变小马甲/);
    assert.match(auto, /安全提示/);
    const manual = build(parseWaTemplateRequest(text + "\n风格：" + style), "Cat");
    assert.ok(manual.includes(style));
    assert.doesNotMatch(manual, /安全提示|本次建议穿戴/);
    const locked = build(parseWaTemplateRequest(text + "\n风格：保持原版，只换文案，保留渐变"), "Cat");
    assert.match(locked, /原版锁定模式/);
    assert.doesNotMatch(locked, /本次建议穿戴|未指定神态/);
  }
});

test("办公场景仍让位于用户参考图、换装和 WA", () => {
  const text = "Cat 在办公室举着蓝色文件夹";
  const scene = detectIpSceneExtension(text);
  assert.equal(scene.role, "Cat");
  assert.match(buildIpSceneExtensionPrompt(scene), /蓝色文件夹/);
  assert.equal(detectIpSceneExtension(text, { hasUserReferenceImages: true }), null);
  assert.equal(detectIpSceneExtension(text, { isWaTemplate: true }), null);
  assert.equal(detectIpSceneExtension("Cat 办公室换装"), null);
});

test("Cat 设计指令不会触发飞书读写，支持明确改行和查询", () => {
  for (const text of ["保留 Cat 的服装，换个风格", "让 Cat 展示手机", "第1张\n主标题：A\n副标题：B\n人物：Cat\n风格：保留原版"]) {
    assert.equal(detectFeishuWaCommand(text), false);
  }
  assert.equal(catTableIntent("飞书第3张人物改成CAT"), "update");
  assert.equal(catTableIntent("统计Cat"), "count");
  assert.equal(detectFeishuWaCommand("主标题：Bonus\n副标题：KTP\n风格：保留原版"), false);
  assert.equal(catTableIntent("列出所有cat记录"), "filter");
  assert.equal(catTableIntent("飞书全表重新分配人物，增加 Cat"), "rewrite");
});

test("数据版按模板、角色、合规标识、同一角色传图，Cat 缺失时停止该条任务", async (t) => {
  const original = globalThis.FileReader;
  t.after(() => {
    if (original) globalThis.FileReader = original;
    else delete globalThis.FileReader;
  });
  globalThis.FileReader = class {
    readAsDataURL(blob) { this.result = blob.url; this.onload(); }
  };
  let missing = false;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("all=1")) return { json: async () => ({ items: [{ name: "cat (3).png", src: "/cat.png" }] }) };
    return { ok: !missing || url.startsWith("/api/wa-"), blob: async () => ({ url }) };
  });
  const text = "WA数据图\n主标题：Boy\n副标题：KTP\n人物：Cat";
  const args = { text, waDataPosterRequest: parseWaDataPosterRequest(text), ezFamilyRole: detectEzFamilyTrigger(text) };
  const result = await prepareOneClickReferences(args);
  assert.equal(result.useWaDataPosterMask, true);
  assert.deepEqual(result.autoRefImages, ["/api/wa-data-templates?random=1", "/cat.png", "/api/wa-data-lockup?format=png", "/cat.png"]);
  assert.match(result.apiText, /Cat 的造型灵感/);
  assert.equal(result.isCat, true);
  assert.doesNotMatch(result.apiText, /最后一张参考图/);
  const regular = await prepareOneClickReferences({ text, waTemplateRequest: parseWaTemplateRequest(text) });
  assert.equal(regular.autoRefImages[0], "/api/wa-templates?random=1&role=Cat&theme=ktp");
  assert.equal(regular.autoRefImages[2], "/api/wa-lockup?format=png");
  const boy = await prepareOneClickReferences({ text, waTemplateRequest: { ...args.waDataPosterRequest, role: "Boy" } });
  assert.equal(boy.autoRefImages[2], "/api/wa-lockup");
  assert.equal(regular.useWaDataPosterMask, false);
  missing = true;
  const failed = await prepareOneClickReferences(args);
  assert.match(failed.referenceError, /Cat/);
  assert.deepEqual(failed.autoRefImages, []);
});
