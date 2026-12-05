import { z } from 'zod';

export const StationStatusSchema = z.enum(['operational', 'skipped', 'unverified']);
export type StationStatus = z.infer<typeof StationStatusSchema>;

export const InterchangeLineSchema = z.enum(['pink', 'purple', 'aqua']);

export const StationNamesSchema = z
  .object({
    en: z.string().min(1),
    mr: z.string().min(1),
    hi: z.string().min(1),
  })
  .strict();

export const PinkLineStationSchema = z
  .object({
    id: z.string().regex(/^pmr-\d{2}$/, 'Station id must follow pmr-XX format'),
    code: z.string().regex(/^PMR-\d{2}$/, 'Station code must follow PMR-XX format'),
    sequence: z.number().int().positive(),
    names: StationNamesSchema,
    status: StationStatusSchema,
    isInterchange: z.boolean(),
    interchangeLines: z.array(InterchangeLineSchema),
    verifiedAlternativeNotes: z.string().min(1).nullable(),
    lastVerifiedAt: z.string().datetime({ offset: true }),
    source: z.string().min(1),
  })
  .strict();

export type PinkLineStation = z.infer<typeof PinkLineStationSchema>;

export const StationsDatasetSchema = z
  .object({
    line: z.literal('pink'),
    lineName: z.string().min(1),
    corridor: z.string().min(1),
    isLiveTelemetry: z.literal(false),
    disclaimer: z.string().min(1),
    lastVerifiedAt: z.string().datetime({ offset: true }),
    source: z.string().min(1),
    stations: z.array(PinkLineStationSchema).min(1),
  })
  .strict()
  .superRefine((dataset, ctx) => {
    const seenIds = new Set<string>();
    const seenCodes = new Set<string>();

    dataset.stations.forEach((station, index) => {
      const expectedSequence = index + 1;
      if (station.sequence !== expectedSequence) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stations', index, 'sequence'],
          message: `Expected sequence ${expectedSequence}, received ${station.sequence}`,
        });
      }

      if (seenIds.has(station.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stations', index, 'id'],
          message: `Duplicate station id: ${station.id}`,
        });
      }
      seenIds.add(station.id);

      if (seenCodes.has(station.code)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stations', index, 'code'],
          message: `Duplicate station code: ${station.code}`,
        });
      }
      seenCodes.add(station.code);

      if (station.isInterchange && station.interchangeLines.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stations', index, 'interchangeLines'],
          message: 'Interchange station must list at least one connecting line',
        });
      }
    });
  });

export type StationsDataset = z.infer<typeof StationsDatasetSchema>;

export const StationsQuerySchema = z.object({
  status: StationStatusSchema.optional(),
  q: z.string().trim().optional(),
});
