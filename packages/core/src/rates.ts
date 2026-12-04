import type { Nation } from "./bands.ts";
import type { Pence } from "./money.ts";
import type { Source } from "./provenance.ts";

/** "2026-27": the council tax year runs 1 April to 31 March. */
export type TaxYear = `${number}-${number}`;

/** The council tax year that `date` falls in. */
export function taxYearFor(date: Date): TaxYear {
  const year = date.getUTCFullYear();
  const start = date.getUTCMonth() >= 3 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}` as TaxYear;
}

/**
 * One billing authority's council tax for a tax year. All amounts are annual
 * Band D charges for two adults, before discounts.
 */
export interface AuthorityRate {
  /** ONS GSS code, e.g. E09000012. The key postcodes.io returns as codes.admin_district. */
  gssCode: string;
  name: string;
  nation: Nation;
  taxYear: TaxYear;
  /**
   * Average Band D across the authority with every precept included: the
   * council, parish or community councils, county or GLA, police, fire and
   * combined authority.
   */
  areaBandD: Pence;
  components: {
    billingAuthority: Pence;
    /** Average across the area. The actual parish or community precept depends on where the property is. */
    localPrecepts: Pence;
    countyOrGla: Pence;
    police: Pence;
    fire: Pence;
    combinedAuthority: Pence;
  };
  /**
   * True when the Band D charge differs across the authority because of parish
   * or community council precepts or special expenses. Then areaBandD is an
   * average and the exact charge depends on the parish.
   */
  variesWithinArea: boolean;
  /** Charges "special expenses" in part of its area, so even unparished addresses can differ. */
  hasSpecialExpenses: boolean;
  source: Source;
}

/**
 * Comparable form of a parish name, so the postcode directory's "St. Mary's" matches the
 * government table's "St Marys". Deliberately strict: an unmatched parish falls back to the
 * average, which is safer than matching the wrong one.
 */
export function normaliseParishName(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bsaint\b/g, "st")
    .trim()
    .replace(/ (?:town|parish|community)$/, "");
}

/**
 * The Band D charge for a place inside an authority, and whether it is exact.
 *
 * The published figure is an average over the whole authority. It is exact when
 * nothing varies within the area, or when the address is known to sit outside
 * any parish (postcodes.io reports "<Council>, unparished area") and the
 * council charges no special expenses: then it is every component except the
 * averaged parish precepts.
 */
export function bandDForPlace(
  authority: AuthorityRate,
  place: { knownUnparished: boolean; parishBandD?: Pence },
): { bandD: Pence; exact: boolean } {
  const c = authority.components;
  const withoutParish = c.billingAuthority + c.countyOrGla + c.police + c.fire + c.combinedAuthority;
  // The parish's own charge. Special expenses are still only an average, so not exact if they apply.
  if (place.parishBandD !== undefined) {
    return { bandD: withoutParish + place.parishBandD, exact: !authority.hasSpecialExpenses };
  }
  if (!authority.variesWithinArea) {
    return { bandD: authority.areaBandD, exact: true };
  }
  if (place.knownUnparished && !authority.hasSpecialExpenses) {
    return { bandD: withoutParish, exact: true };
  }
  return { bandD: authority.areaBandD, exact: false };
}
