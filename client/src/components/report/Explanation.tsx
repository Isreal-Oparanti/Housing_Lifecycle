import { ExternalLink } from "lucide-react";
import { bandCharge, formatGBP, type AuthoritySummary, type Band, type Pence, type Place, type Sourced } from "@truecost/core";
import { displayTaxYear } from "@/lib/check";
import type { CouncilTaxOutcome } from "./model";

/** PRD "Explain": the working behind the number, step by step, with sources. */
export function Explanation({
  place,
  authority,
  bandD,
  taxYear,
  outcome,
}: {
  place: Place;
  authority: AuthoritySummary;
  bandD: Sourced<Pence>;
  taxYear: string;
  outcome: CouncilTaxOutcome;
}) {
  const where = place.postcode ?? place.street ?? `The ${place.outcode} area you chose`;
  const locationSource =
    place.precision === "street" ? "Ordnance Survey road data" : "Office for National Statistics postcode directory";
  const local = authority.nation === "wales" ? "community" : "parish";

  return (
    <section className="mt-10 rounded-3xl bg-white p-6 ring-1 ring-line sm:p-8" aria-labelledby="explanation">
      <h2 id="explanation" className="text-lg font-semibold">
        How we worked this out
      </h2>
      <ol className="mt-5 space-y-4 text-ink-soft">
        <li>
          <strong className="text-ink">{where}</strong> is in {authority.name}
          {place.parish ? `, in ${place.parish} ${local}` : ""}. Source: {locationSource}.
        </li>
        <li>
          {authority.name}&apos;s {displayTaxYear(taxYear)} Band D charge is{" "}
          <strong className="tabular-nums text-ink">{formatGBP(bandD.value)}</strong> a year
          {bandD.confidence === "official"
            ? ", including every precept."
            : place.parishChargeKnown
              ? ", with area charges averaged."
              : ", an average across the council."}{" "}
          {bandD.source?.url && (
            <a
              href={bandD.source.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-2 hover:underline"
            >
              {bandD.source.publisher}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </li>
        {outcome.kind === "charged" && (
          <>
            <li>
              Band {outcome.breakdown.band} pays {outcome.breakdown.ratio.numerator}/{outcome.breakdown.ratio.denominator} of
              Band D: <strong className="tabular-nums text-ink">{formatGBP(outcome.breakdown.annualGross)}</strong> a year.
            </li>
            {outcome.breakdown.annualReduction > 0 && (
              <li>
                Single person discount of 25%:{" "}
                <strong className="tabular-nums text-ink">−{formatGBP(outcome.breakdown.annualReduction)}</strong>.
              </li>
            )}
            <li>
              That&apos;s <strong className="tabular-nums text-ink">{formatGBP(outcome.breakdown.annualNet)}</strong> a
              year, or {formatGBP(outcome.breakdown.monthlyAverage)} a month on average.
            </li>
          </>
        )}
      </ol>
      {outcome.kind === "charged" && authority.components && (
        <ChargeLines
          authority={authority}
          place={place}
          band={outcome.breakdown.band}
          bandD={bandD}
          total={outcome.breakdown.annualGross}
        />
      )}
      <p className="mt-5 text-sm text-muted">
        Your actual bill
        {bandD.confidence === "official"
          ? " can differ by a few pence because councils round each part of the charge separately."
          : place.parishChargeKnown
            ? " could be higher or lower, because some area charges here are averaged."
            : " could be higher or lower, because the parish or community charge here is an average."}
      </p>
    </section>
  );
}

/** The year's charge before any discount, line by line, the way a council bill sets it out. */
function ChargeLines({
  authority,
  place,
  band,
  bandD,
  total,
}: {
  authority: AuthoritySummary;
  place: Place;
  band: Band;
  bandD: Sourced<Pence>;
  total: Pence;
}) {
  const parts = authority.components!;
  const average = bandD.confidence !== "official" && !place.parishChargeKnown;
  const local = authority.nation === "wales" ? "Community council" : "Parish or town council";
  // Whatever the Band D charge holds beyond the other bodies is the local (parish) part:
  // the parish's own charge, the average, or nothing outside a parish.
  const localPart =
    bandD.value - (parts.billingAuthority + parts.countyOrGla + parts.police + parts.fire + parts.combinedAuthority);
  const localLabel = average
    ? `${local} (average across ${authority.name})`
    : place.parishChargeKnown
      ? `${place.parish} parish`
      : local;
  const lines = [
    { label: `${authority.name} council`, value: parts.billingAuthority },
    { label: localLabel, value: localPart },
    { label: authority.nation === "wales" ? "County" : "County council or Greater London Authority", value: parts.countyOrGla },
    { label: "Police", value: parts.police },
    { label: "Fire and rescue", value: parts.fire },
    { label: "Combined authority", value: parts.combinedAuthority },
  ].filter((line) => line.value > 0);

  return (
    <table className="mt-5 w-full max-w-lg text-sm">
      <caption className="mb-2 text-left font-semibold">Band {band}, a year, before any discount</caption>
      <tbody className="divide-y divide-line">
        {lines.map((line) => (
          <tr key={line.label}>
            <th scope="row" className="py-1.5 pr-4 text-left font-normal text-ink-soft">
              {line.label}
            </th>
            <td className="py-1.5 text-right tabular-nums">{formatGBP(bandCharge(authority.nation, band, line.value))}</td>
          </tr>
        ))}
        <tr>
          <th scope="row" className="py-1.5 pr-4 text-left font-semibold">
            Total
          </th>
          <td className="py-1.5 text-right font-semibold tabular-nums">{formatGBP(total)}</td>
        </tr>
      </tbody>
    </table>
  );
}
