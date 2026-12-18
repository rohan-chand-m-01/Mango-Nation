import test from "node:test";
import assert from "node:assert/strict";
import { checkOrderWeight } from "../src/lib/commerce/pricing";

test("orders may weigh up to 2,000 kg", () => {
  assert.doesNotThrow(() => checkOrderWeight(1_999_999));
  assert.doesNotThrow(() => checkOrderWeight(2_000_000));
  assert.throws(() => checkOrderWeight(2_000_001), /bulk enquiry/);
});
