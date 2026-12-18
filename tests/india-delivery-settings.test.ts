import test from "node:test";
import assert from "node:assert/strict";
import { deliverySchema } from "../src/lib/operations/validation";

const settings = {
  standardPaise: 8000, expressPaise: 15000, freeAbovePaise: 150000,
  codEnabled: false, expressEnabled: false, pinPrefixes: [],
};

test("delivery settings preserve an optional pickup PIN", () => {
  const legacy = deliverySchema.parse(settings);
  assert.equal(legacy.pickupPin, "");
  assert.deepEqual(legacy.pickupPins, []);
  assert.equal(legacy.indiaWideEstimates, false);
  const configured = deliverySchema.parse({ ...settings, indiaWideEstimates: true, pickupPin: "600067" });
  assert.equal(configured.pickupPin, "600067");
  assert.equal(configured.indiaWideEstimates, true);
  assert.equal(deliverySchema.safeParse({ ...settings, pickupPin: "123" }).success, false);
  const multiple = deliverySchema.parse({ ...settings, pickupPins: ["600067", "601201"] });
  assert.deepEqual(multiple.pickupPins, ["600067", "601201"]);
  assert.equal(deliverySchema.safeParse({ ...settings, pickupPins: ["123"] }).success, false);
});
