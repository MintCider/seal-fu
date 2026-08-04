export const attributes = ["敏捷", "洞察", "力量", "意志"] as const;
export type Attribute = typeof attributes[number];

export const statusEffects = ["迟缓", "眩晕", "虚弱", "动摇", "激怒", "中毒"] as const;
export type StatusEffect = typeof statusEffects[number];

export const attributeEffects: Record<Attribute, readonly [StatusEffect, StatusEffect]> = {
  "敏捷": ["迟缓", "激怒"],
  "洞察": ["眩晕", "激怒"],
  "力量": ["虚弱", "中毒"],
  "意志": ["动摇", "中毒"],
};

export const attributeAliasConfigKeys: Record<Attribute, string> = {
  "敏捷": "敏捷检定别名",
  "洞察": "洞察检定别名",
  "力量": "力量检定别名",
  "意志": "意志检定别名",
};

export const defaultAttributeAliases: Record<Attribute, readonly string[]> = {
  "敏捷": ["dex", "dexterity"],
  "洞察": ["ins", "insight"],
  "力量": ["mig", "might"],
  "意志": ["wlp", "willpower"],
};

export const numToChinese = {
  1: "一",
  2: "二",
  3: "三",
  4: "四",
  5: "五",
  6: "六"
}

export const emoToKey = {
  "钦佩": "钦佩",
  "自卑": "钦佩",
  "忠诚": "忠诚",
  "猜忌": "忠诚",
  "喜爱": "喜爱",
  "憎恨": "喜爱"
}

export const emoToValue = {
  "钦佩": 1,
  "自卑": -1,
  "忠诚": 1,
  "猜忌": -1,
  "喜爱": 1,
  "憎恨": -1
}

export const negEmo = {
  "钦佩": "自卑",
  "自卑": "钦佩",
  "忠诚": "猜忌",
  "猜忌": "忠诚",
  "喜爱": "憎恨",
  "憎恨": "喜爱"
};

export const fuHelp = `最终物语规则相关指令：

.set fu：切换到最终物语规则
.st：人物卡管理；字段和别名参见 .fu st，命令用法参见 .st help
.sn fu/fuS/fuD：设置长版、短版或属性版自动群名片
.rc：检定指令
.ri：先攻指令
.buff：异常状态指令
.ds：属性骰临时调整指令
.bond：羁绊指令
.clk：命刻指令

详细说明：https://github.com/MintCider/seal-fu`;

export const fuStHelp = `最终物语人物卡字段：

字段 | 常用别名
敏捷 | dex、dexterity
洞察 | ins、insight
力量 | mig、might
意志 | wlp、willpower
当前生命值 | hp、hit points、生命值
最大生命值 | hpmax、生命值上限
当前精神值 | mp、mind points、精神值
最大精神值 | mpmax、精神值上限
当前物资点 | ip、inventory points、物资点
最大物资点 | ipmax、物资点上限
物语点 | fp、fabula points
金币 | z、zenit
先攻修正值 | im、initiative modifier
物防 | pd、defense、物理防御
魔防 | md、magic defense、魔法防御

模板字段和 .st 别名固定；骰主配置的四维别名仅用于 .rc、.ds 以及物防/魔防的简单动态公式。
物防、魔防可以直接设置整数，例如 .st pd10；也可以保存 DiceScript 计算值，例如 .st &pd=mig+1。简单公式会规范化为当前属性（该例为 当前力量+1），从而跟随异常状态和 .ds 调整变化。

.st 命令本身的用法请参考 .st help。`;

export const rcHelp = `最终物语检定指令：

.rc <属性1>+<属性2>[修正值]

属性支持敏捷、洞察、力量、意志及骰主配置的别名（默认 dex、ins、mig、wlp），不区分大小写。
属性后可以直接指定正整数骰面，适用于未录入人物卡的情况。

示例：
.rc 敏捷+洞察+1
.rc mig+wlp-2
.rc mig10+mig10`;

export const riHelp = `最终物语先攻检定指令：

.ri [修正值]

自动进行一次“当前敏捷+当前洞察+先攻修正值”的检定，可以附加一个整数修正值。

示例：
.ri
.ri +3`;

export const buffHelp = `最终物语异常状态指令：

.buff <异常状态>：切换异常状态
.buff add <异常状态>：附加异常状态
.buff del <异常状态>：消除异常状态
.buff clr：消除全部异常状态

支持：迟缓、眩晕、虚弱、动摇、激怒、中毒`;

export const dsHelp = `最终物语临时调整属性骰指令：

.ds <属性><调整值>：将对应属性骰增大或减小相应级别
.ds rst <属性>：重置对应属性骰
.ds rst all：重置全部属性骰

属性支持敏捷、洞察、力量、意志及骰主配置的别名（默认 dex、ins、mig、wlp），不区分大小写；调整值必须是带正负号的整数。

示例：
.ds 力量+1：力量属性骰增大一级（6 ➯ 8 ➯ 10 ➯ 12）
.ds dex-1：敏捷属性骰减小一级（12 ➯ 10 ➯ 8 ➯ 6）`;

export const bondHelp = `最终物语羁绊指令：

.bond add <名字> <情感>：与目标建立羁绊
.bond del <编号>/<名字>：遗忘对应羁绊
.bond clr：遗忘全部羁绊
.bond emo add <编号>/<名字> <情感>：添加情感
.bond emo del <编号>/<名字> <情感>：遗忘情感
.bond list：查看全部羁绊

支持：钦佩、自卑、忠诚、猜忌、喜爱、憎恨`;

export const clkHelp = `最终物语命刻指令：

.clk add <名字> <大小> [进度]：创建命刻，进度默认为 0
.clk del <名字>：删除命刻
.clk clr：删除全部命刻
.clk fill <名字> <进度变化>：改变命刻进度
.clk list：查看群内全部命刻

大小必须是正整数，初始进度必须是非负整数，进度变化必须是整数。`;

export type Clock = {
  name: string;
  size: number;
  current: number;
};
