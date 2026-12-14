import { describe, expect, it } from "vitest";
import { bestPrice, type Promotion } from "./promotions";

const base = { active: true, service_ids: [], weekdays: [], starts_on: null, ends_on: null, start_time: null, end_time: null } as unknown as Promotion;
const extra = { ...base, id: "e", discount_type: "extra", discount_value: 2000, weekdays: [6], start_time: "18:00", end_time: null } as Promotion;
const promo = { ...base, id: "p", discount_type: "fixed", discount_value: 1000 } as Promotion;

describe("valor adicional", () => {
  it("soma o adicional no dia e horário escolhidos", () => {
    // sábado 19/12/2026 19:00 em Brasília
    expect(bestPrice([extra], "s", 10000, "2026-12-19T19:00:00-03:00").price).toBe(12000);
  });
  it("não soma fora do horário", () => {
    expect(bestPrice([extra], "s", 10000, "2026-12-19T10:00:00-03:00").price).toBe(10000);
  });
  it("soma depois do desconto", () => {
    expect(bestPrice([extra, promo], "s", 10000, "2026-12-19T19:00:00-03:00").price).toBe(11000);
  });
});
