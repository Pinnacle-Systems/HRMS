/**
 * Readers for adding employees above the free allowance. The quote says whether
 * payment is `required`; its amount field names have not been seen yet.
 */
import {
  asRecord,
  num,
  readBreakdown,
  readDue,
  text,
  unwrap,
  type Breakdown,
  type DueView,
} from "./billingLogic";

export type TopupQuote = Breakdown & { extra: number | null };

/** The quote when there is something to pay now, otherwise null. */
export const readTopupQuote = (value: unknown): TopupQuote | null => {
  const record = asRecord(unwrap(value));
  const breakdown = readBreakdown(record);
  const total = num(record, "grandTotal") ?? breakdown.total;
  if (record?.required === false) return null;
  if (record?.required !== true && (total === null || total <= 0)) return null;
  return {
    ...breakdown,
    total,
    extra: num(record, "unpaidExtraEmployees", "extraEmployees", "quantity"),
  };
};

export type TopupInfo = { quote: TopupQuote | null; due: DueView | null };

export const readTopupInfo = (quote: unknown, due: unknown): TopupInfo => ({
  quote: readTopupQuote(quote),
  due: readDue(due),
});

const ABOUT_THE_LIMIT =
  /free allowance|top[\s_-]?up|(employee|seat|user|ess)[^.]{0,30}limit|limit[^.]{0,30}(employee|seat|user|\bess\b)/i;

/** Whether a refused add looks like the employee limit. The docs name no error code. */
export const isEmployeeLimitError = (error: unknown) => {
  const record = asRecord(error);
  if (!record) return false;
  return (
    record.status === 402 ||
    ABOUT_THE_LIMIT.test(`${text(record, "code", "error")} ${text(record, "message")}`)
  );
};
