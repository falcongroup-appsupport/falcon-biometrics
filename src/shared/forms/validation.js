import { z } from 'zod';

/** Every reason / comment / remarks field: required, 5–255 characters (spaces at the ends don't count) */
export const REASON_MIN = 5;
export const REASON_MAX = 255;

/**
 * Message for a reason value, or undefined when it's fine.
 * label: shown in the message, e.g. "Cancellation reason".
 */
export function reasonError(value, label = 'Reason', { min = REASON_MIN, max = REASON_MAX } = {}) {
  const v = String(value ?? '').trim();
  const plural = /[^s]s$/i.test(label); // "Remarks are required", "Reason is required"
  if (!v) return `${label} ${plural ? 'are' : 'is'} required`;
  if (v.length < min) {
    const left = min - v.length;
    return `${label} must be at least ${min} characters — add ${left} more`;
  }
  if (v.length > max) return `${label} must be ${max} characters or less — remove ${v.length - max}`;
  return undefined;
}

/** zod field with the same rule and messages as reasonError() */
export const reasonSchema = (label = 'Reason', opts) =>
  z.string().superRefine((value, ctx) => {
    const message = reasonError(value, label, opts);
    if (message) ctx.addIssue({ code: 'custom', message });
  });
