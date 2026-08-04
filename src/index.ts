import {
  Attribute,
  bondHelp,
  buffHelp,
  clkHelp,
  Clock,
  dsHelp,
  emoToKey,
  emoToValue,
  fuHelp,
  fuStHelp,
  negEmo,
  numToChinese,
  rcHelp,
  riHelp,
  statusEffects,
  StatusEffect,
} from "./data";
import {
  genAttrStatusExpr,
  getAttributeAliasIndex,
  normalizeAttributeInput,
  normalizeDefenseExpressions,
  parseClocks,
  readCurrentAttributes,
  refreshPlayerGroupCard,
  rmBondByIdx,
  rollDice,
  UserInputError,
} from "./util";

// 帮助指令
function commandFu(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  if (cmdArgs.getArgN(1) === "st") {
    seal.replyToSender(ctx, msg, fuStHelp);
  } else {
    seal.replyToSender(ctx, msg, fuHelp);
  }
  return seal.ext.newCmdExecuteResult(true);
}

// 检定
function commandRc(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const aliasIndex = getAttributeAliasIndex();
  const command = cmdArgs.getArgN(1);
  if (command === "help") {
    seal.replyToSender(ctx, msg, rcHelp);
    return seal.ext.newCmdExecuteResult(true);
  }

  const checkStr = normalizeAttributeInput(cmdArgs.getRestArgsFrom(1));
  const attributePattern = `(?:${aliasIndex.pattern})`;
  const checkRegExp = new RegExp(`^(${attributePattern}\\d*)\\+(${attributePattern}\\d*)([+-]\\d+)?$`, "i");
  const matches = checkStr.match(checkRegExp);
  if (!matches) {
    seal.replyToSender(ctx, msg, "检定格式有误，可使用 .rc help 查看使用说明");
    return seal.ext.newCmdExecuteResult(true);
  }

  const attrRegExp = new RegExp(`^(${aliasIndex.pattern})(\\d+)?$`, "i");
  const attr1Match = matches[1].match(attrRegExp);
  const attr2Match = matches[2].match(attrRegExp);
  if (!attr1Match || !attr2Match) {
    seal.replyToSender(ctx, msg, "检定格式有误，可使用 .rc help 查看使用说明");
    return seal.ext.newCmdExecuteResult(true);
  }

  const attribute1 = aliasIndex.aliases[normalizeAttributeInput(attr1Match[1])];
  const attribute2 = aliasIndex.aliases[normalizeAttributeInput(attr2Match[1])];
  const hasExplicitDs1 = attr1Match[2] !== undefined;
  const hasExplicitDs2 = attr2Match[2] !== undefined;
  const explicitDs1 = hasExplicitDs1 ? Number(attr1Match[2]) : 0;
  const explicitDs2 = hasExplicitDs2 ? Number(attr2Match[2]) : 0;
  if (
    (hasExplicitDs1 && (!Number.isSafeInteger(explicitDs1) || explicitDs1 <= 0)) ||
    (hasExplicitDs2 && (!Number.isSafeInteger(explicitDs2) || explicitDs2 <= 0))
  ) {
    seal.replyToSender(ctx, msg, "指定骰面必须是正整数");
    return seal.ext.newCmdExecuteResult(true);
  }

  const currentAttributes = readCurrentAttributes(ctx, [attribute1, attribute2]);
  const attributeNumber1 = hasExplicitDs1 ? explicitDs1 : currentAttributes[attribute1];
  const attributeNumber2 = hasExplicitDs2 ? explicitDs2 : currentAttributes[attribute2];
  for (const [attribute, dice] of [[attribute1, attributeNumber1], [attribute2, attributeNumber2]] as const) {
    if (!dice) {
      seal.replyToSender(ctx, msg, `${seal.vars.strGet(ctx, "$t玩家")[0]}未设置${attribute}属性`);
      return seal.ext.newCmdExecuteResult(true);
    }
  }

  const modifier = matches[3] ?? "";
  const modifierNumber = Number(modifier || 0);
  const roll1 = rollDice(attributeNumber1);
  const roll2 = rollDice(attributeNumber2);
  const result = roll1 + roll2 + modifierNumber;
  const hr = roll1 > roll2 ? roll1 : roll2;
  const fumble = roll1 === 1 && roll2 === 1;
  const criticalSuccess = roll1 === roll2 && roll1 >= 6;
  const expression = `d${attributeNumber1}${hasExplicitDs1 ? "" : genAttrStatusExpr(ctx, attribute1)}` +
    `+d${attributeNumber2}${hasExplicitDs2 ? "" : genAttrStatusExpr(ctx, attribute2)}${modifier}`;
  const rolls = `[${roll1}+${roll2}${modifier}]=${result}`;
  seal.replyToSender(
    ctx,
    msg,
    `${seal.vars.strGet(ctx, "$t玩家")[0]}的${attribute1}+${attribute2}${modifier}检定结果为：` +
      `${expression}=${rolls} ${fumble ? "大失败！" : ""}${criticalSuccess ? "大成功！" : ""}\nHR：${hr}`,
  );
  return seal.ext.newCmdExecuteResult(true);
}

// 先攻检定
function commandRi(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const modifier = cmdArgs.getArgN(1);
  if (modifier === "help") {
    seal.replyToSender(ctx, msg, riHelp);
    return seal.ext.newCmdExecuteResult(true);
  }
  if (!modifier.match(/^([+-]\d+)?$/)) {
    seal.replyToSender(ctx, msg, "先攻检定的额外修正值格式错误，可以使用 .ri help 查看使用说明");
    return seal.ext.newCmdExecuteResult(true);
  }
  const currentAttributes = readCurrentAttributes(ctx, ["敏捷", "洞察"]);
  const dexNumber = currentAttributes["敏捷"];
  if (!dexNumber) {
    seal.replyToSender(ctx, msg, `${seal.vars.strGet(ctx, "$t玩家")[0]}未设置敏捷属性`);
    return seal.ext.newCmdExecuteResult(true);
  }
  const insNumber = currentAttributes["洞察"];
  if (!insNumber) {
    seal.replyToSender(ctx, msg, `${seal.vars.strGet(ctx, "$t玩家")[0]}未设置洞察属性`);
    return seal.ext.newCmdExecuteResult(true);
  }
  const modifierNumber = modifier ? Number(modifier) : 0;
  const dexRoll = rollDice(dexNumber);
  const insRoll = rollDice(insNumber);
  const im = seal.vars.intGet(ctx, "先攻修正值")[0];
  const result = dexRoll + insRoll + modifierNumber + im;
  const fumble = dexRoll === 1 && insRoll === 1;
  const criticalSuccess = dexRoll === insRoll && dexRoll >= 6;
  seal.replyToSender(ctx, msg,
    seal.vars.strGet(ctx, "$t玩家")[0] + `的先攻检定结果为：` +
    `d${dexNumber}` + genAttrStatusExpr(ctx, "敏捷") +
    `+d${insNumber}` + genAttrStatusExpr(ctx, "洞察") +
    `${im >= 0 ? `+${im}（先攻修正）` : `${im}（先攻修正）`}${modifier ? modifier : ""}=` +
    `[${dexRoll}+${insRoll}${im >= 0 ? `+${im}` : `${im}`}${modifier ? modifier : ""}]=${result} ` +
    `${fumble ? "大失败！" : ""}${criticalSuccess ? "大成功！" : ""}`
  );
  return seal.ext.newCmdExecuteResult(true);
}

// 异常状态
function commandBuff(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const command = cmdArgs.getArgN(1);
  switch (command) {
    case "help": {
      seal.replyToSender(ctx, msg, buffHelp);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "迟缓":
    case "眩晕":
    case "虚弱":
    case "动摇":
    case "激怒":
    case "中毒": {
      const effect = seal.vars.intGet(ctx, command)[0];
      if (effect) {
        seal.vars.intSet(ctx, command, 0);
        refreshPlayerGroupCard(ctx);
        seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `的${command}状态消退了……`);
        return seal.ext.newCmdExecuteResult(true);
      } else {
        seal.vars.intSet(ctx, command, 1);
        refreshPlayerGroupCard(ctx);
        seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `进入${command}状态了……`);
        return seal.ext.newCmdExecuteResult(true);
      }
    }
    case "add": {
      const effect = cmdArgs.getArgN(2);
      if (!statusEffects.includes(effect as StatusEffect)) {
        seal.replyToSender(ctx, msg, "异常状态有误，可使用 .buff help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      seal.vars.intSet(ctx, effect, 1);
      refreshPlayerGroupCard(ctx);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `进入${effect}状态了……`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "del": {
      const effect = cmdArgs.getArgN(2);
      if (!statusEffects.includes(effect as StatusEffect)) {
        seal.replyToSender(ctx, msg, "异常状态有误，可使用 .buff help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      seal.vars.intSet(ctx, effect, 0);
      refreshPlayerGroupCard(ctx);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `的${effect}状态消退了……`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "clr": {
      for (const effect of statusEffects) {
        seal.vars.intSet(ctx, effect, 0);
      }
      refreshPlayerGroupCard(ctx);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `的全部状态消退了……`);
      return seal.ext.newCmdExecuteResult(true);
    }
    default: {
      seal.replyToSender(ctx, msg, "格式有误，可使用 .buff help 查看使用说明");
      return seal.ext.newCmdExecuteResult(true);
    }
  }
}

// 属性增减
function commandDs(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const aliasIndex = getAttributeAliasIndex();
  const command = cmdArgs.getArgN(1);
  if (command === "help") {
    seal.replyToSender(ctx, msg, dsHelp);
    return seal.ext.newCmdExecuteResult(true);
  }
  // Reset dice size
  if (command === "rst") {
    const rawAttribute = normalizeAttributeInput(cmdArgs.getArgN(2));
    if (rawAttribute === "all") {
      for (const attribute of ["敏捷", "洞察", "力量", "意志"] as const) {
        seal.vars.intSet(ctx, `$fu${attribute}调整`, 0);
      }
      refreshPlayerGroupCard(ctx);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + "全部属性骰的临时变动重置了");
      return seal.ext.newCmdExecuteResult(true);
    }
    const attribute = aliasIndex.aliases[rawAttribute];
    if (!attribute) {
      seal.replyToSender(ctx, msg, "属性有误，可使用 .ds help 查看使用说明");
      return seal.ext.newCmdExecuteResult(true);
    }
    seal.vars.intSet(ctx, `$fu${attribute}调整`, 0);
    refreshPlayerGroupCard(ctx);
    seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `${attribute}属性骰的临时变动重置了`);
    return seal.ext.newCmdExecuteResult(true);
  }
  // Adjust dice size
  const dsStr = normalizeAttributeInput(cmdArgs.getRestArgsFrom(1));
  const checkRegExp = new RegExp(`^(${aliasIndex.pattern})([+-]\\d+)$`, "i");
  const matches = dsStr.match(checkRegExp);
  if (!matches) {
    seal.replyToSender(ctx, msg, "属性变动格式有误，可使用 .ds help 查看使用说明");
    return seal.ext.newCmdExecuteResult(true);
  }
  const attribute: Attribute = aliasIndex.aliases[normalizeAttributeInput(matches[1])];
  const modifier = matches[2];
  let ds = seal.vars.intGet(ctx, `$fu${attribute}调整`)[0];
  ds += Number(modifier);
  seal.vars.intSet(ctx, `$fu${attribute}调整`, ds);
  refreshPlayerGroupCard(ctx);
  seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `${attribute}属性骰临时${modifier}`);
  return seal.ext.newCmdExecuteResult(true);
}

// 羁绊
function commandBond(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const bondNum = seal.vars.intGet(ctx, "羁绊数")[0];
  const command = cmdArgs.getArgN(1);
  switch (command) {
    case "help": {
      seal.replyToSender(ctx, msg, bondHelp);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "add": {
      if (bondNum >= 6) {
        seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `已有${bondNum}条羁绊，不能再添加新羁绊`);
        return seal.ext.newCmdExecuteResult(true);
      }
      const name = cmdArgs.getArgN(2);
      const emo = cmdArgs.getArgN(3);
      if (!["钦佩", "自卑", "忠诚", "猜忌", "喜爱", "憎恨"].includes(emo)) {
        seal.replyToSender(ctx, msg, "情感有误，可使用 .bond help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      seal.vars.strSet(ctx, `羁绊${numToChinese[bondNum + 1]}`, name);
      seal.vars.intSet(ctx, `羁绊${numToChinese[bondNum + 1]}${emoToKey[emo]}`, emoToValue[emo]);
      seal.vars.intSet(ctx, "羁绊数", bondNum + 1);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<${name}>建立了${emo}羁绊`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "del": {
      const target = cmdArgs.getArgN(2);
      let index = 0;
      if (target.match(/^[1-6]$/)) {
        if (Number(target) > bondNum) {
          seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `没有第${target}条羁绊`);
          return seal.ext.newCmdExecuteResult(true);
        }
        index = Number(target)
      }
      for (let i = 1; i <= bondNum; i++) {
        if (seal.vars.strGet(ctx, `羁绊${numToChinese[i]}`)[0] === target) {
          index = i;
          break;
        }
      }
      if (index === 0) {
        seal.replyToSender(ctx, msg, `找不到要遗忘的目标羁绊：${target}`);
        return seal.ext.newCmdExecuteResult(true);
      }
      rmBondByIdx(ctx, index);
      if (target.match(/^[1-6]$/)) {
        seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `不再有第${target}条羁绊`);
      } else {
        seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<${target}>不再有羁绊`);
      }
      return seal.ext.newCmdExecuteResult(true);
    }
    case "clr": {
      for (let i = 1; i <= 6; i++) {
        seal.vars.strSet(ctx, `羁绊${numToChinese[i]}`, "");
        seal.vars.intSet(ctx, `羁绊${numToChinese[i]}钦佩`, 0);
        seal.vars.intSet(ctx, `羁绊${numToChinese[i]}忠诚`, 0);
        seal.vars.intSet(ctx, `羁绊${numToChinese[i]}喜爱`, 0);
      }
      seal.vars.intSet(ctx, "羁绊数", 0);
      seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `遗忘了全部羁绊`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "emo": {
      const option = cmdArgs.getArgN(2);
      const target = cmdArgs.getArgN(3);
      const emo = cmdArgs.getArgN(4);
      let index = 0;
      if (target.match(/^[1-6]$/)) {
        if (Number(target) > bondNum) {
          seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `没有第${target}条羁绊`);
          return seal.ext.newCmdExecuteResult(true);
        }
        index = Number(target)
      }
      for (let i = 1; i <= bondNum; i++) {
        if (seal.vars.strGet(ctx, `羁绊${numToChinese[i]}`)[0] === target) {
          index = i;
          break;
        }
      }
      if (index === 0) {
        seal.replyToSender(ctx, msg, `找不到目标羁绊：${target}`);
        return seal.ext.newCmdExecuteResult(true);
      }
      if (!["钦佩", "自卑", "忠诚", "猜忌", "喜爱", "憎恨"].includes(emo)) {
        seal.replyToSender(ctx, msg, "情感有误，可使用 .bond help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      switch (option) {
        case "add": {
          if (seal.vars.intGet(ctx, `羁绊${numToChinese[index]}${emoToKey[emo]}`)[0] === 0) {
            seal.vars.intSet(ctx, `羁绊${numToChinese[index]}${emoToKey[emo]}`, emoToValue[emo]);
            seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<` + seal.vars.strGet(ctx, `羁绊${numToChinese[index]}`)[0] + `>的羁绊增加了${emo}情感`);
            return seal.ext.newCmdExecuteResult(true);
          } else {
            seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<` + seal.vars.strGet(ctx, `羁绊${numToChinese[index]}`)[0] + `>的羁绊已有` +
              `${seal.vars.intGet(ctx, `羁绊${numToChinese[index]}${emoToKey[emo]}`)[0] === emoToValue[emo] ? emo : negEmo[emo]}情感，` +
              `不能再增加${emo}情感`);
            return seal.ext.newCmdExecuteResult(true);
          }
        }
        case "del": {
          if (seal.vars.intGet(ctx, `羁绊${numToChinese[index]}${emoToKey[emo]}`)[0] === emoToValue[emo]) {
            seal.vars.intSet(ctx, `羁绊${numToChinese[index]}${emoToKey[emo]}`, 0);
            seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<` + seal.vars.strGet(ctx, `羁绊${numToChinese[index]}`)[0] + `>的羁绊不再有${emo}情感`);
            return seal.ext.newCmdExecuteResult(true);
          } else {
            seal.replyToSender(ctx, msg, seal.vars.strGet(ctx, "$t玩家")[0] + `与<` + seal.vars.strGet(ctx, `羁绊${numToChinese[index]}`)[0] + `>的羁绊不存在${emo}情感`);
            return seal.ext.newCmdExecuteResult(true);
          }
        }
        default: {
          seal.replyToSender(ctx, msg, "不支持的情感操作，可使用 .bond help 查看使用说明");
          return seal.ext.newCmdExecuteResult(true);
        }
      }
    }
    case "list": {
      let result = "";
      for (let i = 1; i <= bondNum; i++) {
        result += `羁绊${numToChinese[i]}：${seal.vars.strGet(ctx, `羁绊${numToChinese[i]}`)[0]}-`;
        let admiration = "";
        let loyalty = "";
        let affection = "";
        switch (seal.vars.intGet(ctx, `羁绊${numToChinese[i]}钦佩`)[0]) {
          case 1:
            admiration = "钦佩";
            break;
          case -1:
            admiration = "自卑";
            break;
          default:
            admiration = "";
        }
        switch (seal.vars.intGet(ctx, `羁绊${numToChinese[i]}忠诚`)[0]) {
          case 1:
            loyalty = "忠诚";
            break;
          case -1:
            loyalty = "猜忌";
            break;
          default:
            loyalty = "";
        }
        switch (seal.vars.intGet(ctx, `羁绊${numToChinese[i]}喜爱`)[0]) {
          case 1:
            affection = "喜爱";
            break;
          case -1:
            affection = "憎恨";
            break;
          default:
            affection = "";
        }
        if (affection && (admiration || loyalty)) {
          affection = "与" + affection;
        }
        if (loyalty && admiration && affection) {
          loyalty = "、" + loyalty;
        }
        if (loyalty && admiration && !affection) {
          loyalty = "与" + loyalty;
        }
        result += admiration + loyalty + affection + "\n";
      }
      seal.replyToSender(ctx, msg, result ? result : seal.vars.strGet(ctx, "$t玩家")[0] + "无羁绊");
      return seal.ext.newCmdExecuteResult(true);
    }
    default: {
      seal.replyToSender(ctx, msg, "格式有误，可使用 .bond help 查看使用说明");
      return seal.ext.newCmdExecuteResult(true);
    }
  }
}

// 命刻
function commandClk(ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs): seal.CmdExecuteResult {
  const command = cmdArgs.getArgN(1);
  if (command === "help") {
    seal.replyToSender(ctx, msg, clkHelp);
    return seal.ext.newCmdExecuteResult(true);
  }
  if (command === "clr") {
    seal.vars.strSet(ctx, "$gfu_clocks", JSON.stringify([]));
    seal.replyToSender(ctx, msg, "群内全部命刻已删除");
    return seal.ext.newCmdExecuteResult(true);
  }

  const clocks: Clock[] = parseClocks(seal.vars.strGet(ctx, "$gfu_clocks")[0]);
  switch (command) {
    case "add": {
      const name = cmdArgs.getArgN(2);
      const size = cmdArgs.getArgN(3);
      const current = cmdArgs.getArgN(4);
      if (!name) {
        seal.replyToSender(ctx, msg, "命刻名称不能为空，可使用 .clk help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      if (!size.match(/^[1-9]\d*$/) || !Number.isSafeInteger(Number(size))) {
        seal.replyToSender(ctx, msg, "命刻大小有误，可使用 .clk help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      if (current && (!current.match(/^\d+$/) || !Number.isSafeInteger(Number(current)))) {
        seal.replyToSender(ctx, msg, "命刻进度有误，可使用 .clk help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      let currentNum = current ? Number(current) : 0;
      if (currentNum > Number(size)) {
        currentNum = Number(size);
      }
      clocks.push({
        name,
        size: Number(size),
        current: currentNum,
      });
      seal.vars.strSet(ctx, "$gfu_clocks", JSON.stringify(clocks));
      seal.replyToSender(ctx, msg, `已创建大小为${size}的命刻：${name}`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "del": {
      const name = cmdArgs.getArgN(2);
      const index = clocks.findIndex(clock => clock.name === name);
      if (index === -1) {
        seal.replyToSender(ctx, msg, `群内不存在命刻：${name}`);
        return seal.ext.newCmdExecuteResult(true);
      }
      clocks.splice(index, 1);
      seal.vars.strSet(ctx, "$gfu_clocks", JSON.stringify(clocks));
      seal.replyToSender(ctx, msg, `已删除命刻：${name}`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "fill": {
      const name = cmdArgs.getArgN(2);
      const numStr = cmdArgs.getArgN(3);
      const index = clocks.findIndex(clock => clock.name === name);
      if (index === -1) {
        seal.replyToSender(ctx, msg, `群内不存在命刻：${name}`);
        return seal.ext.newCmdExecuteResult(true);
      }
      if (!numStr.match(/^[+-]?\d+$/)) {
        seal.replyToSender(ctx, msg, "数字有误，可使用 .clk help 查看使用说明");
        return seal.ext.newCmdExecuteResult(true);
      }
      clocks[index].current += Number(numStr);
      if (clocks[index].current < 0) {
        clocks[index].current = 0;
      }
      if (clocks[index].current > clocks[index].size) {
        clocks[index].current = clocks[index].size;
      }
      seal.vars.strSet(ctx, "$gfu_clocks", JSON.stringify(clocks));
      seal.replyToSender(ctx, msg, `命刻：${clocks[index].name}，大小：${clocks[index].size}，当前进度：${clocks[index].current}\n`);
      return seal.ext.newCmdExecuteResult(true);
    }
    case "list": {
      let result = "";
      for (const clock of clocks) {
        result += `命刻：${clock.name}，大小：${clock.size}，当前进度：${clock.current}\n`;
      }
      seal.replyToSender(ctx, msg, result ? result : "群内无命刻");
      return seal.ext.newCmdExecuteResult(true);
    }
    default: {
      seal.replyToSender(ctx, msg, "格式有误，可使用 .clk help 查看使用说明");
      return seal.ext.newCmdExecuteResult(true);
    }
  }
}

function formatErrorForLog(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const detail = error instanceof UserInputError && error.detail !== undefined
    ? `\nCaused by: ${formatErrorForLog(error.detail)}`
    : "";
  return `${error.stack ?? `${error.name}: ${error.message}`}${detail}`;
}

function registerCommand(ext: seal.ExtInfo, key: string, help: string, func: (ctx: seal.MsgContext, msg: seal.Message, cmdArgs: seal.CmdArgs, ext: seal.ExtInfo) => seal.CmdExecuteResult) {
  const cmd = seal.ext.newCmdItemInfo();
  cmd.name = key;
  cmd.help = help;
  cmd.solve = (ctx, msg, cmdArgs) => {
    try {
      return func(ctx, msg, cmdArgs, ext);
    } catch (error) {
      console.error(
        `[seal-fu] command failed\ncommand=${key}\nrawArgs=${cmdArgs.rawArgs}\n${formatErrorForLog(error)}`,
      );
      const userMessage = error instanceof UserInputError
        ? error.message
        : "最终物语指令执行失败，请检查命令格式和人物卡字段；若问题持续，请将骰子日志交给维护者";
      seal.replyToSender(ctx, msg, userMessage);
      return seal.ext.newCmdExecuteResult(true);
    }
  };
  ext.cmdMap[key] = cmd;
}

function stCallBack(ctx: seal.MsgContext, msg: seal.Message, _cmdArgs: seal.CmdArgs): void {
  if (seal.vars.strGet(ctx, "$tSystem")[0] !== "fu" || !msg.message.startsWith(".st")) {
    return;
  }

  try {
    if (normalizeDefenseExpressions(ctx, getAttributeAliasIndex())) {
      refreshPlayerGroupCard(ctx);
    }
  } catch (error) {
    console.error(
      `[seal-fu] failed to normalize defense expressions\nmessage=${msg.message}\n${formatErrorForLog(error)}`,
    );
    seal.replyToSender(
      ctx,
      msg,
      "物防/魔防公式规范化失败，请检查动态值是否为合法 DiceScript 表达式；若问题持续，请将骰子日志交给维护者",
    );
  }
}

function main() {
  // 注册扩展
  let ext = seal.ext.find("seal-fu");
  if (!ext) {
    ext = seal.ext.new("seal-fu", "Mint Cider", __PLUGIN_VERSION__);
    seal.ext.register(ext);
    registerCommand(ext, "fu", fuHelp, commandFu);
    registerCommand(ext, "rc", rcHelp, commandRc);
    registerCommand(ext, "ri", riHelp, commandRi);
    registerCommand(ext, "buff", buffHelp, commandBuff);
    registerCommand(ext, "ds", dsHelp, commandDs);
    registerCommand(ext, "bond", bondHelp, commandBond);
    registerCommand(ext, "clk", clkHelp, commandClk);
    ext.onCommandReceived = stCallBack;
  }
}

main();
