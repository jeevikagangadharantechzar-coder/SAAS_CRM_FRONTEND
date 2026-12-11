import React from "react";
import getSymbolFromCurrency from "currency-symbol-map";
import {
  DollarSign,
  Euro,
  IndianRupee,
  PoundSterling,
  JapaneseYen,
  SwissFranc,
} from "lucide-react";
import {
  TbCurrencyDollarAustralian,
  TbCurrencyDollarCanadian,
  TbCurrencyDollarSingapore,
  TbCurrencyDirham,
  TbCurrencyRiyal,
  TbCurrencyYuan,
  TbCurrencyWon,
  TbCurrencyRubel,
  TbCurrencyLira,
  TbCurrencyNaira,
  TbCurrencyBaht,
  TbCurrencyZloty,
  TbCurrencyReal,
  TbCurrencyTaka,
} from "react-icons/tb";

export const CURRENCY_SYMBOLS = {
  USD: "$",
  EUR: "€",
  INR: "₹",
  GBP: "£",
  JPY: "¥",
  AUD: "A$",
  CAD: "C$",
  CHF: "CHF",
  MYR: "RM",
  AED: "د.إ",
  SGD: "S$",
  ZAR: "R",
  SAR: "﷼",
};

const CURRENCY_ICONS = {
  USD: DollarSign,
  EUR: Euro,
  INR: IndianRupee,
  GBP: PoundSterling,
  JPY: JapaneseYen,
  CHF: SwissFranc,
  AUD: TbCurrencyDollarAustralian,
  CAD: TbCurrencyDollarCanadian,
  SGD: TbCurrencyDollarSingapore,
  AED: TbCurrencyDirham,
  SAR: TbCurrencyRiyal,
  CNY: TbCurrencyYuan,
  KRW: TbCurrencyWon,
  RUB: TbCurrencyRubel,
  TRY: TbCurrencyLira,
  NGN: TbCurrencyNaira,
  THB: TbCurrencyBaht,
  PLN: TbCurrencyZloty,
  BRL: TbCurrencyReal,
  BDT: TbCurrencyTaka,
};

/**
 * Returns the display symbol for a currency code (e.g. INR -> ₹, EUR -> €).
 */
export const getCurrencySymbol = (currencyCode = "USD") => {
  const code = String(currencyCode || "").trim().toUpperCase();
  if (!code) return "$";
  return CURRENCY_SYMBOLS[code] || getSymbolFromCurrency(code) || code;
};

/**
 * Resolves a deal's currency from deal.currency or trailing code in deal.value.
 */
export const resolveDealCurrency = (deal, fallback = "INR") => {
  if (deal?.currency && String(deal.currency).trim()) {
    return String(deal.currency).trim().toUpperCase();
  }
  if (deal?.value) {
    const match = String(deal.value).trim().match(/^[\d,]+(?:\.\d+)?\s*([A-Za-z]{3})$/);
    if (match) return match[1].toUpperCase();
  }
  return fallback;
};

/**
 * Formats a deal value string/number with its currency code.
 */
export const formatDealValueWithCurrency = (val, currencyCode) => {
  if (val === undefined || val === null || val === "") return "-";
  const str = String(val).trim();
  const match = str.match(/^([\d,]+(?:\.\d+)?)\s*([A-Za-z]+)?$/);
  if (!match) return str;
  const rawNumber = Number(match[1].replace(/,/g, ""));
  if (Number.isNaN(rawNumber)) return str;
  const currency = (match[2] || currencyCode || "").toUpperCase();
  const formattedNumber = rawNumber.toLocaleString("en-IN");
  return currency ? `${formattedNumber} ${currency}` : formattedNumber;
};

/**
 * Renders the appropriate vector icon logo for a currency code.
 */
export const CurrencyLogo = ({ currency = "USD", size = 18, className = "" }) => {
  const code = String(currency || "USD").trim().toUpperCase();
  const IconComponent = CURRENCY_ICONS[code];

  if (IconComponent) {
    return <IconComponent size={size} className={className} aria-label={code} />;
  }

  const symbol = getCurrencySymbol(code);
  const fontSize = symbol.length > 2 ? "9" : symbol.length === 2 ? "12" : "16";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      className={className}
      role="img"
      aria-label={code}
    >
      <text
        x="12"
        y="17"
        textAnchor="middle"
        fill="currentColor"
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        {symbol}
      </text>
    </svg>
  );
};

export default CurrencyLogo;
