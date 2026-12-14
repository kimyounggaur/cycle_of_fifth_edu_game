import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Odo } from "@/ui/Odo";
import { Lala } from "@/ui/Lala";
import { BellIcon, LockIcon, MenuIcon, PropIcon, StarIcon } from "@/ui/icons";

describe("3D 렌더 소품", () => {
  it("캐릭터 그림은 시계판에 넣을 수 있는 SVG이며 읽기와 누르기를 방해하지 않는다", () => {
    const odo = renderToStaticMarkup(<Odo size={36} />);
    const lala = renderToStaticMarkup(<Lala size={24} />);
    expect(odo).toContain('width="36"');
    expect(lala).toContain('width="24"');
    expect(odo).toContain("03_odo_cuckoo.webp");
    expect(lala).toContain("04_lala_owl.webp");
    for (const svg of [odo, lala]) {
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('focusable="false"');
    }
  });
  it("보상을 획득한 경우에만 금빛 렌더를 그린다", () => {
    expect(renderToStaticMarkup(<StarIcon />)).not.toContain("12_gold_star.webp");
    expect(renderToStaticMarkup(<BellIcon />)).not.toContain("11_golden_bell.webp");
    expect(renderToStaticMarkup(<StarIcon on />)).toContain("12_gold_star.webp");
    expect(renderToStaticMarkup(<BellIcon on />)).toContain("11_golden_bell.webp");
    expect(renderToStaticMarkup(<LockIcon />)).toContain("16_stage_lock.webp");
  });
  it("모든 소품과 메뉴 그림은 앱의 로컬 에셋을 쓴다", () => {
    const props = ["tower", "workshop", "odo", "lala", "gear", "bell", "star", "lantern", "notebook", "key", "lock", "playground", "sharp", "flat"] as const;
    const icons = props.map((name) => renderToStaticMarkup(<PropIcon name={name} />));
    for (const name of ["tower", "playground", "notebook", "settings"] as const) {
      icons.push(renderToStaticMarkup(<MenuIcon name={name} />));
    }
    for (const html of icons) {
      const path = html.match(/href="(\/assets\/odo3d\/[^"]+\.webp)"/)?.[1];
      expect(path).toBeDefined();
      expect(existsSync(resolve(process.cwd(), "public", "." + path))).toBe(true);
    }
  });
});
