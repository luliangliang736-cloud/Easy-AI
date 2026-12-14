// “保留 Cat 的服装、换个风格”属于创作。角色词本身不能授权改写飞书记录。
export function catTableIntent(text = "") {
  if (!/(?:^|[^a-z0-9])cat(?=$|[^a-z0-9])/i.test(text)) return null;
  const source = text.replace(/\s+/g, "");
  const table = /飞书|表格|多维表|主表|全表|记录/.test(source);
  const row = /第[0-9一二两三四五六七八九十]+(?:(?:到|至|-|~)[0-9一二两三四五六七八九十]+)?张/.test(source);
  if (table && /(新增|添加|创建).*(WA|海报|需求|记录)/i.test(source)) return "create";
  if (/(主标题|副标题|headline|subline)[：:]/i.test(source)) return "design";
  if (row && (/人物(?:改成|改为|设为|设置为)cat/i.test(source) || (table && /人物[=：:]cat/i.test(source)))) return "update";
  if (/^(查看|列出|筛选|过滤)/.test(source) || (table && /查看|列出|筛选|过滤|展示/.test(source))) return "filter";
  if (/^统计|^cat有?(多少|几条|几张)/i.test(source) || (table && /统计|多少|几条|几张/.test(source))) return "count";
  if (table && (row || /全表|全部|所有/.test(source))
      && /重写|重新分配|改写|重填|均衡|平衡|增加|减少/.test(source)) return "rewrite";
  return "design";
}

export function detectFeishuWaCommand(text = "") {
  const source = String(text || "").replace(/\s+/g, "");
  if (!source) return false;
  if (/生成前[0-9一二两三四五六七八九十]+张.*?(WA|wa|海报)/i.test(source)) return false;
  const catIntent = catTableIntent(text);
  if (catIntent) return catIntent !== "design";
  // 没点名角色的完整 WA 文案也会自动选到 Cat。“保留原版”等风格要求不属于改表动作。
  if (!/飞书|表格|多维表|主表|全表|记录|新增|创建|添加/.test(source)
      && /(?:主标题|headline)[：:]/i.test(source) && /(?:副标题|副文案|subline|subtitle)[：:]/i.test(source)) return false;
  const hasTableTarget = /(飞书|表格|文档|AI设计图|ai设计图|Boy|Girl|Robot|robot|机器人|真人版|人物|角色|服装|服饰|风格|前[0-9一二两三四五六七八九十]+张|第[0-9一二两三四五六七八九十]+张)/i.test(source);
  const hasAction = /(修改|改成|改为|设为|设置为|清空|删除|移除|减少|降低|增加|提高|只要|保留|控制在|少一些|少一点|不要太多|统计|查看|多少|创建|新建|建立|复制|添加|加入|重新|重写|改写|重填|重新填充|刷新|变化|换一版|换一批|平衡|均衡)/.test(source);
  return hasTableTarget && hasAction;
}
