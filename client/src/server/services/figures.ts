import { bandDForPlace, type AuthorityRate, type AuthoritySummary, type Pence, type Sourced } from "@truecost/core";

export function authoritySummary(authority: AuthorityRate): AuthoritySummary {
  return {
    gssCode: authority.gssCode,
    name: authority.name,
    nation: authority.nation,
    areaBandD: authority.areaBandD,
    variesWithinArea: authority.variesWithinArea,
    components: authority.components,
  };
}

/**
 * The Band D charge for a place, with its provenance. Where parish or community
 * precepts make the charge vary and we can't pin the address down, the figure
 * is the published average, labelled as an estimate rather than presented as
 * the bill.
 */
export function bandDFigure(
  authority: AuthorityRate,
  knownUnparished = false,
  parish?: string,
  parishBandD?: Pence,
): Sourced<Pence> {
  const { bandD, exact } = bandDForPlace(authority, { knownUnparished, parishBandD });
  if (parish && parishBandD !== undefined) {
    return {
      value: bandD,
      confidence: exact ? "official" : "estimated",
      source: authority.source,
      note: exact
        ? `Includes ${parish}'s own parish charge.`
        : `Includes ${parish}'s own parish charge. ${authority.name} also has special charges that differ by area, which are averaged.`,
    };
  }
  if (exact) {
    return {
      value: bandD,
      confidence: "official",
      source: authority.source,
      note:
        authority.variesWithinArea && knownUnparished
          ? `This postcode isn't in a parish, so no parish council charge is added.`
          : undefined,
    };
  }
  const local = authority.nation === "wales" ? "community council" : "parish or town council";
  return {
    value: bandD,
    confidence: "estimated",
    source: authority.source,
    note: parish
      ? `This home is in ${parish}. We don't have that ${local}'s own charge yet, so we use an average for all of ${authority.name}. Your actual bill could be higher or lower.`
      : `This uses an average ${local} charge for all of ${authority.name}. Your actual bill could be higher or lower.`,
  };
}
