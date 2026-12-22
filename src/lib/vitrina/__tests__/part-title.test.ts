import assert from "node:assert/strict";
import { isOtherSide, partTitle } from "@/lib/vitrina/part-title";

assert.equal(partTitle("Prag / lung / întreg / L"), "Prag, lung, întreg, stânga");
assert.equal(partTitle("Prag 4/5uși R"), "Prag 4/5 uși dreapta");
assert.equal(partTitle("Порог 4/5 дверей R", "ru"), "Порог 4/5 дверей правая сторона");
assert.equal(partTitle("Prag / element reparație / L==R"), "Prag, element reparație, stânga sau dreapta");
assert.equal(partTitle("Carenaje față 1set==2buc L++R"), "Carenaje față set 2 buc stânga + dreapta");
assert.equal(partTitle("Arca aripă spate 4/5uși SDN==HB L"), "Arca aripă spate 4/5 uși SDN/HB stânga");
assert.equal(partTitle("Scară++++prag interior ușă față L"), "Scară + prag interior ușă față stânga");
// Notele interne nu ajung la client.
assert.equal(partTitle("Carenaj spate L / nu mai comandăm /"), "Carenaj spate stânga");
assert.equal(partTitle("Prag 4/5uși L / 2buc 15 euro /"), "Prag 4/5 uși stânga");
assert.equal(partTitle("Carenaj față HB R /5buc--175 /"), "Carenaj față HB dreapta");
assert.equal(partTitle("Semnalizator față galben R /133/"), "Semnalizator față galben dreapta");
assert.equal(partTitle("Подкрылок задний L / больше не заказываем /", "ru"), "Подкрылок задний левая сторона");

const left = { externalCode: "P14623 1", description: "Prag / lung / întreg / L" };
assert.equal(isOtherSide(left, { externalCode: "P14623 2", description: "Prag / lung / întreg / R" }), true);
assert.equal(isOtherSide(left, { externalCode: "P14623 2M", description: "Prag / lung / întreg / R" }), false);
assert.equal(isOtherSide(left, { externalCode: "P14623 2", description: "Prag ușă față R" }), false);
assert.equal(isOtherSide(left, { externalCode: null, description: "Prag / lung / întreg / R" }), false);

console.log("part title tests passed");
