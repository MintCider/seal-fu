import {
  Attribute,
  attributeAliasConfigKeys,
  attributeEffects,
  attributes,
  Clock,
  defaultAttributeAliases,
  numToChinese,
} from "./data";

export type AttributeAliasIndex = {
  aliases: Record<string, Attribute>;
  pattern: string;
};

function normalizeAlias(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseAliasConfig(attribute: Attribute, rawValue: string): string[] {
  let value: unknown;
  try {
    value = JSON.parse(rawValue);
  } catch (error) {
    throw new Error(`配置“${attributeAliasConfigKeys[attribute]}”不是有效的 JSON：${String(error)}`);
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`配置“${attributeAliasConfigKeys[attribute]}”必须是字符串数组`);
  }
  return value;
}

export function registerConfigs(ext: seal.ExtInfo): void {
  for (const attribute of attributes) {
    seal.ext.registerStringConfig(
      ext,
      attributeAliasConfigKeys[attribute],
      JSON.stringify(defaultAttributeAliases[attribute]),
      `仅用于 .rc、.ds 及物防/魔防简单动态公式的${attribute}别名，JSON 字符串数组`,
      "检定别名",
    );
  }
}

export function buildAttributeAliasIndex(
  configuredAliases: Record<Attribute, readonly string[]>,
): AttributeAliasIndex {
  const aliases: Record<string, Attribute> = {};
  for (const attribute of attributes) {
    for (const alias of [attribute, `当前${attribute}`, ...configuredAliases[attribute]]) {
      const normalized = normalizeAlias(alias);
      if (!normalized) {
        throw new Error(`${attribute}的检定别名不能为空`);
      }
      const existing = aliases[normalized];
      if (existing && existing !== attribute) {
        throw new Error(`检定别名“${alias}”同时指向${existing}和${attribute}`);
      }
      aliases[normalized] = attribute;
    }
  }
  const pattern = Object.keys(aliases)
    .sort((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");
  return { aliases, pattern };
}

export function getAttributeAliasIndex(ext: seal.ExtInfo): AttributeAliasIndex {
  const configuredAliases = {} as Record<Attribute, readonly string[]>;
  for (const attribute of attributes) {
    configuredAliases[attribute] = parseAliasConfig(
      attribute,
      seal.ext.getStringConfig(ext, attributeAliasConfigKeys[attribute]),
    );
  }
  return buildAttributeAliasIndex(configuredAliases);
}

export function normalizeAttributeInput(value: string): string {
  return normalizeAlias(value);
}

export function readCurrentAttributes(
  ctx: seal.MsgContext,
  requestedAttributes: readonly Attribute[],
): Record<Attribute, number> {
  const uniqueAttributes = Array.from(new Set(requestedAttributes));
  const tempVariables = uniqueAttributes.map((_, index) => `$tFU当前属性${index}`);
  const statements = uniqueAttributes.map(
    (attribute, index) => `${tempVariables[index]} = 当前${attribute}`,
  );
  seal.format(ctx, `{${statements.join("; ")}; ""}`);

  const result = {} as Record<Attribute, number>;
  for (let index = 0; index < uniqueAttributes.length; index += 1) {
    const attribute = uniqueAttributes[index];
    const [value, exists] = seal.vars.intGet(ctx, tempVariables[index]);
    if (!exists) {
      throw new Error(`无法读取计算属性“当前${attribute}”`);
    }
    result[attribute] = value;
  }
  return result;
}

export function refreshPlayerGroupCard(ctx: seal.MsgContext): void {
  if (ctx.player.autoSetNameTemplate) {
    seal.setPlayerGroupCard(ctx, ctx.player.autoSetNameTemplate);
  }
}

export function canonicalizeDefenseExpression(
  expression: string,
  aliasIndex: AttributeAliasIndex,
): string | null {
  const normalized = normalizeAlias(expression);
  const matches = normalized.match(new RegExp(`^(${aliasIndex.pattern})([+-]\\d+)?$`, "i"));
  if (!matches) {
    return null;
  }
  const attribute = aliasIndex.aliases[normalizeAlias(matches[1])];
  return `当前${attribute}${matches[2] ?? ""}`;
}

export function normalizeDefenseExpressions(
  ctx: seal.MsgContext,
  aliasIndex: AttributeAliasIndex,
): boolean {
  let changed = false;
  for (const defense of ["物防", "魔防"]) {
    const [expression, exists] = seal.vars.computedGet(ctx, defense);
    if (!exists) {
      continue;
    }
    const canonical = canonicalizeDefenseExpression(expression, aliasIndex);
    if (canonical && canonical !== expression) {
      seal.vars.computedSet(ctx, defense, canonical);
      changed = true;
    }
  }
  return changed;
}

export function rmBondByIdx(ctx: seal.MsgContext, index: number): void {
  const bondNum = seal.vars.intGet(ctx, "羁绊数")[0];
  for (let i = index; i <= bondNum - 1; i += 1) {
    seal.vars.strSet(ctx, `羁绊${numToChinese[i]}`, seal.vars.strGet(ctx, `羁绊${numToChinese[i + 1]}`)[0]);
    seal.vars.intSet(ctx, `羁绊${numToChinese[i]}钦佩`, seal.vars.intGet(ctx, `羁绊${numToChinese[i + 1]}钦佩`)[0]);
    seal.vars.intSet(ctx, `羁绊${numToChinese[i]}忠诚`, seal.vars.intGet(ctx, `羁绊${numToChinese[i + 1]}忠诚`)[0]);
    seal.vars.intSet(ctx, `羁绊${numToChinese[i]}喜爱`, seal.vars.intGet(ctx, `羁绊${numToChinese[i + 1]}喜爱`)[0]);
  }
  seal.vars.strSet(ctx, `羁绊${numToChinese[bondNum]}`, "");
  seal.vars.intSet(ctx, `羁绊${numToChinese[bondNum]}钦佩`, 0);
  seal.vars.intSet(ctx, `羁绊${numToChinese[bondNum]}忠诚`, 0);
  seal.vars.intSet(ctx, `羁绊${numToChinese[bondNum]}喜爱`, 0);
  seal.vars.intSet(ctx, "羁绊数", bondNum - 1);
}

export function rollDice(dice: number): number {
  return Math.floor(Math.random() * dice) + 1;
}

export function genAttrStatusExpr(ctx: seal.MsgContext, attribute: Attribute): string {
  const activeEffects = attributeEffects[attribute].filter(
    (effect) => seal.vars.intGet(ctx, effect)[0] !== 0,
  );
  const levelAdjustment = seal.vars.intGet(ctx, `$fu${attribute}调整`)[0];
  const parts: string[] = [...activeEffects];
  if (levelAdjustment) {
    parts.push(levelAdjustment > 0 ? `ds+${levelAdjustment}` : `ds${levelAdjustment}`);
  }
  return parts.length ? `（${parts.join("、")}）` : "";
}

export function parseClocks(rawValue: string): Clock[] {
  if (!rawValue) {
    return [];
  }
  let value: unknown;
  try {
    value = JSON.parse(rawValue);
  } catch (error) {
    throw new Error(`命刻数据不是有效的 JSON：${String(error)}`);
  }
  if (!Array.isArray(value)) {
    throw new Error("命刻数据必须是数组");
  }
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`第 ${index + 1} 条命刻数据不是对象`);
    }
    const { name, size, current } = item as Partial<Clock>;
    if (typeof name !== "string" || !name) {
      throw new Error(`第 ${index + 1} 条命刻缺少有效名称`);
    }
    if (!Number.isInteger(size) || (size as number) <= 0) {
      throw new Error(`命刻“${name}”的大小必须是正整数`);
    }
    if (!Number.isInteger(current) || (current as number) < 0 || (current as number) > (size as number)) {
      throw new Error(`命刻“${name}”的进度必须是 0 到 ${size} 之间的整数`);
    }
    return { name, size: size as number, current: current as number };
  });
}
