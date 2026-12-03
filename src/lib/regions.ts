export const DEFAULT_REGION = "NL";

export const REGIONS: { code: string; name: string }[] = [
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "GB", name: "United Kingdom" },
  { code: "IE", name: "Ireland" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "PT", name: "Portugal" },
  { code: "AT", name: "Austria" },
  { code: "CH", name: "Switzerland" },
  { code: "DK", name: "Denmark" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "FI", name: "Finland" },
  { code: "PL", name: "Poland" },
  { code: "AU", name: "Australia" },
];

export function normalizeRegion(value: string | null | undefined): string {
  const code = (value ?? "").toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : DEFAULT_REGION;
}

export const regionName = (code: string) =>
  REGIONS.find((r) => r.code === code)?.name ?? code;
