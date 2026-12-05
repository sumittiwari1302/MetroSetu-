import { z } from 'zod';

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const ComplaintDraftInputSchema = z
  .object({
    category: z.enum(['auto_fare', 'shuttle_service']).default('auto_fare'),
    language: z.enum(['en', 'mr']).default('en'),
    quotedFareInr: z.number().finite().min(0).max(50000).optional(),
    estimatedFareInr: z.number().finite().min(0).max(50000).optional(),
    distanceKm: z.number().finite().positive().max(200).optional(),
    vehiclePlate: optionalTrimmedString(32),
    routeNumber: optionalTrimmedString(32),
    incidentLocation: optionalTrimmedString(160),
    incidentTimestamp: optionalTrimmedString(64),
    notes: optionalTrimmedString(500),
  })
  .superRefine((data, ctx) => {
    if (
      data.category === 'auto_fare' &&
      (data.quotedFareInr === undefined || data.estimatedFareInr === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quotedFareInr'],
        message:
          'Auto-fare complaints require both quotedFareInr and estimatedFareInr.',
      });
    }
  });

export type ComplaintDraftInput = z.infer<typeof ComplaintDraftInputSchema>;
