import { describe, expect, it } from "vitest";
import { sellerName, site, type SellerLegal } from "@/lib/site";

describe("sellerName", () => {
  it("names the shop in the right case while no legal entity is set", () => {
    expect(sellerName("nominative", null)).toBe(`інтернет-магазин ${site.name}`);
    expect(sellerName("genitive", null)).toBe(`інтернет-магазину ${site.name}`);
  });

  it("uses the legal entity as is in both cases when no genitive form is given", () => {
    const legal: SellerLegal = { entity: "ФОП Шевченко Тарас Григорович", taxId: "1234567890" };
    expect(sellerName("nominative", legal)).toBe("ФОП Шевченко Тарас Григорович");
    expect(sellerName("genitive", legal)).toBe("ФОП Шевченко Тарас Григорович");
  });

  it("uses the genitive form of the legal entity when it is given", () => {
    const legal: SellerLegal = {
      entity: "ФОП Шевченко Тарас Григорович",
      entityGenitive: "ФОП Шевченка Тараса Григоровича",
    };
    expect(sellerName("nominative", legal)).toBe("ФОП Шевченко Тарас Григорович");
    expect(sellerName("genitive", legal)).toBe("ФОП Шевченка Тараса Григоровича");
  });

  it("defaults to site.legal", () => {
    expect(sellerName("nominative")).toBe(sellerName("nominative", site.legal));
    expect(sellerName("genitive")).toBe(sellerName("genitive", site.legal));
  });
});
