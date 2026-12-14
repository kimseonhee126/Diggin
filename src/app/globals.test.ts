import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Tailwind v4 는 버튼 커서를 기본(화살표)으로 두므로, 누를 수 있는 곳은 손가락 커서가 되게 전역에서 지정한다
const css = readFileSync(path.join(import.meta.dirname, "globals.css"), "utf8");

describe("globals.css 커서", () => {
  it("누를 수 있는 버튼, 탭, 라벨은 손가락 커서가 된다", () => {
    const rule = css.match(/([^{}]*)\{\s*cursor:\s*pointer;?\s*\}/);
    expect(rule, "cursor: pointer 규칙이 없어요").not.toBeNull();
    const selectors = rule![1];
    for (const s of ['button:not(:disabled)', '[role="button"]', '[role="tab"]', "summary", "label:has(input)"]) expect(selectors).toContain(s);
  });

  it("비활성 버튼은 손가락 커서가 되지 않는다", () => {
    expect(css).toMatch(/:disabled[^{]*\{\s*cursor:\s*not-allowed/);
  });
});
