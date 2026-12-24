import assert from "node:assert/strict";
import test from "node:test";

import { strFromU8, unzipSync } from "fflate";

import { isExportPeriod, listExportPeriods } from "../../../packages/domain/src/index.ts";
import { toCsv, toXlsx } from "../src/lib/export-file.ts";

const table = (rows) => ({ name: "Khoản chi", columns: [{ header: "Ngày", type: "date" }, { header: "Tên", type: "text" }, { header: "Tiền", type: "money" }], rows });

test("CSV giữ tiếng Việt, dấu phẩy, xuống dòng và không cho chạy công thức", () => {
  const csv = toCsv(table([["2026-12-24", 'Phở, "đặc biệt"\nít bánh', -5000], [null, "=1+1", 0], [null, "-2kg", 1.5]]));
  assert.equal(csv, '\uFEFFNgày,Tên,Tiền\r\n2026-12-24,"Phở, ""đặc biệt""\nít bánh",-5000\r\n,\'=1+1,0\r\n,\'-2kg,1.5\r\n');
});

test("Excel ghi ngày và tiền thành số, chữ được thoát ký tự", () => {
  const files = unzipSync(toXlsx([table([["2026-12-24", "<A> & \u0001B", 40000], [null, "=1+1", null]]), { ...table([]), name: "Tài sản" }]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  // 24/12/2026 là ngày thứ 46380 trong Excel.
  assert.match(sheet, /<c r="A2" s="2"><v>46380<\/v><\/c>/);
  assert.match(sheet, /&lt;A&gt; &amp; B</);
  assert.match(sheet, /<c r="C2" s="3"><v>40000<\/v><\/c>/);
  assert.match(sheet, /<c r="B3" s="0" t="inlineStr"><is><t xml:space="preserve">=1\+1</);
  assert.ok(files["xl/worksheets/sheet2.xml"]);
});

test("khoảng thời gian", () => {
  assert.deepEqual(listExportPeriods("2026-01").map((item) => item.value), ["2026-01", "2025-12", "2026", "2025", "all"]);
  assert.deepEqual(listExportPeriods("2026-12", "2026-03")[0], { value: "2026-03", label: "Tháng 3/2026" });
  assert.equal(listExportPeriods("2026-12", "sai").length, 5);
  assert.deepEqual(["all", "2026", "2026-12", "2026-13", "202", ""].map(isExportPeriod), [true, true, true, false, false, false]);
});
