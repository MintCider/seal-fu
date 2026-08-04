import assert from "node:assert/strict";
import test from "node:test";

import { defaultAttributeAliases } from "../src/data";
import type { Attribute } from "../src/data";
import {
  buildAttributeAliasIndex,
  canonicalizeDefenseExpression,
  getAttributeAliasIndex,
  parseClocks,
  UserInputError,
} from "../src/util";

function aliases(overrides: Partial<Record<Attribute, readonly string[]>> = {}) {
  return { ...defaultAttributeAliases, ...overrides };
}

test("attribute aliases are normalized and regex metacharacters are escaped", () => {
  const index = buildAttributeAliasIndex(aliases({ "敏捷": ["DEX", "d.ex"] }));

  assert.equal(index.aliases.dex, "敏捷");
  assert.equal(index.aliases["当前力量"], "力量");
  assert.equal(canonicalizeDefenseExpression(" d.ex + 2 ", index), "当前敏捷+2");
  assert.equal(canonicalizeDefenseExpression("dXex+2", index), null);
});

test("attribute aliases reject empty and conflicting values", () => {
  assert.throws(
    () => buildAttributeAliasIndex(aliases({ "敏捷": [""] })),
    /不能为空/,
  );
  assert.throws(
    () => buildAttributeAliasIndex(aliases({ "敏捷": ["shared"], "力量": ["SHARED"] })),
    /同时指向敏捷和力量/,
  );
});

test("simple defense formulas use current attributes", () => {
  const index = buildAttributeAliasIndex(aliases({ "力量": ["mig", "肌力"] }));

  assert.equal(canonicalizeDefenseExpression("MIG+1", index), "当前力量+1");
  assert.equal(canonicalizeDefenseExpression("肌力-2", index), "当前力量-2");
  assert.equal(canonicalizeDefenseExpression("当前力量", index), "当前力量");
  assert.equal(canonicalizeDefenseExpression("max(当前力量,当前敏捷)+1", index), null);
});

test("built-in English attribute aliases are case-insensitive", () => {
  const index = getAttributeAliasIndex();

  assert.equal(index.aliases.dex, "敏捷");
  assert.equal(index.aliases.mig, "力量");
  assert.equal(canonicalizeDefenseExpression("MiG+1", index), "当前力量+1");
  assert.equal(canonicalizeDefenseExpression("WILLPOWER-2", index), "当前意志-2");
});

test("clock data is parsed and validated", () => {
  assert.deepEqual(parseClocks(""), []);
  assert.deepEqual(parseClocks('[{"name":"危机","size":6,"current":2}]'), [
    { name: "危机", size: 6, current: 2 },
  ]);
  assert.throws(() => parseClocks("not json"), UserInputError);
  assert.throws(() => parseClocks('[{"name":"危机","size":0,"current":0}]'), /命刻数据格式无效/);
  assert.throws(() => parseClocks('[{"name":"危机","size":6,"current":7}]'), /命刻数据格式无效/);
});
