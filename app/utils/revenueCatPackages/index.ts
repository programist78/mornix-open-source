import type { PurchasesPackage } from "react-native-purchases";
import { PLAN } from "@/const/plan";

export type RevenueCatPackageKind =
  | "annual"
  | "monthly"
  | "annualOffer";

const PLAN_IDENTIFIERS: Record<RevenueCatPackageKind, string> = {
  annual: PLAN.RC_ANNUAL,
  monthly: PLAN.RC_MONTHLY,
  annualOffer: PLAN.ANNUAL_OFFER,
};

export const PACKAGE_KIND_BY_PLAN = {
  RC_ANNUAL: "annual",
  RC_MONTHLY: "monthly",
  ANNUAL_OFFER: "annualOffer",
} satisfies Record<keyof typeof PLAN, RevenueCatPackageKind>;

export function findRevenueCatPackage(
  packages: PurchasesPackage[],
  kind: RevenueCatPackageKind,
) {
  const exactPackage = packages.find(
    (pack) => pack.identifier === PLAN_IDENTIFIERS[kind],
  );
  if (exactPackage) return exactPackage;

  if (kind === "annualOffer") {
    return packages.find((pack) => {
      const searchText = getPackageSearchText(pack);
      return isAnnualPackage(pack) && searchText.includes("offer");
    });
  }

  if (kind === "annual") {
    return packages.find((pack) => {
      const searchText = getPackageSearchText(pack);
      return isAnnualPackage(pack) && !searchText.includes("offer");
    });
  }

  return packages.find(isMonthlyPackage);
}

function isAnnualPackage(pack: PurchasesPackage) {
  const searchText = getPackageSearchText(pack);
  return (
    searchText.includes("annual") ||
    searchText.includes("yearly") ||
    searchText.includes("year") ||
    searchText.includes("p1y")
  );
}

function isMonthlyPackage(pack: PurchasesPackage) {
  const searchText = getPackageSearchText(pack);
  return (
    searchText.includes("monthly") ||
    searchText.includes("month") ||
    searchText.includes("p1m")
  );
}

function getPackageSearchText(pack: PurchasesPackage) {
  const { product } = pack;
  return [
    pack.identifier,
    pack.packageType,
    product.identifier,
    product.subscriptionPeriod ?? "",
  ]
    .join(" ")
    .toLowerCase();
}
