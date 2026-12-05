import { z } from 'zod';

export const LocalizedTextSchema = z
  .object({
    en: z.string().min(1),
    mr: z.string().min(1),
    hi: z.string().min(1),
  })
  .strict();

export const VerificationStatusSchema = z.enum(['verified', 'unverified']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const InterchangeLineSchema = z.enum(['pink', 'purple', 'aqua']);
export const TargetInterchangeLineSchema = z.enum(['purple', 'aqua']);
export type TargetInterchangeLine = z.infer<typeof TargetInterchangeLineSchema>;

export const InterchangeStepTypeSchema = z.enum([
  'paid_area_exit',
  'footover_bridge',
  'security_reentry',
  'ticketing',
  'platform_connectivity',
]);

export const REQUIRED_INTERCHANGE_STEP_TYPES = [
  'paid_area_exit',
  'footover_bridge',
  'security_reentry',
  'ticketing',
  'platform_connectivity',
] as const;

export const InterchangeTicketingSchema = z
  .object({
    separateTicketRequired: z.literal(true),
    paidAreaContinuous: z.literal(false),
    qrRule: LocalizedTextSchema,
    ncmcRule: LocalizedTextSchema,
  })
  .strict();

export const ConnectingLineSchema = z
  .object({
    line: TargetInterchangeLineSchema,
    lineNumber: z.number().int().positive(),
    name: LocalizedTextSchema,
    corridor: LocalizedTextSchema,
    operator: z.string().min(1),
    stationLevel: z.enum(['underground', 'elevated', 'at_grade']),
    platformDetailsStatus: VerificationStatusSchema,
    guidance: LocalizedTextSchema,
  })
  .strict();

export const InterchangeStepSchema = z
  .object({
    order: z.number().int().positive(),
    id: z.string().min(1),
    type: InterchangeStepTypeSchema,
    title: LocalizedTextSchema,
    instruction: LocalizedTextSchema,
    applicableLines: z.array(TargetInterchangeLineSchema).min(1),
    estimatedMinutes: z.number().nonnegative().optional(),
    approxDistanceMeters: z.number().positive().optional(),
    landmark: LocalizedTextSchema.optional(),
    verificationStatus: VerificationStatusSchema,
    accessibility: z
      .object({
        status: VerificationStatusSchema,
        note: LocalizedTextSchema,
      })
      .strict(),
  })
  .strict();

export type InterchangeStepItem = z.infer<typeof InterchangeStepSchema>;

export const AccessibilitySummaryItemSchema = z
  .object({
    id: z.string().min(1),
    status: VerificationStatusSchema,
    description: LocalizedTextSchema,
  })
  .strict();

export const DistrictCourtInterchangeSchema = z
  .object({
    id: z.literal('district-court'),
    stationId: z.literal('pmr-23'),
    stationCode: z.literal('PMR-23'),
    stationNames: LocalizedTextSchema,
    fromLine: z.literal('pink'),
    toLines: z.array(TargetInterchangeLineSchema).min(2),
    estimatedTotalWalkMinutes: z.number().int().positive(),
    bridgeDistanceMeters: z.literal(150),
    requiresPaidAreaExit: z.literal(true),
    requiresSecurityReentry: z.literal(true),
    isLiveTelemetry: z.literal(false),
    ticketing: InterchangeTicketingSchema,
    connectingLines: z.array(ConnectingLineSchema).min(2),
    steps: z.array(InterchangeStepSchema).min(5),
    accessibilitySummary: z.array(AccessibilitySummaryItemSchema).min(1),
    unverifiedItems: z.array(z.string().min(1)).min(1),
    disclaimer: LocalizedTextSchema,
    lastVerifiedAt: z.string().datetime({ offset: true }),
    source: z.string().min(1),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seenStepIds = new Set<string>();
    const seenStepTypes = new Set<string>();

    data.steps.forEach((step, index) => {
      const expectedOrder = index + 1;
      if (step.order !== expectedOrder) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['steps', index, 'order'],
          message: `Expected step order ${expectedOrder}, received ${step.order}`,
        });
      }

      if (seenStepIds.has(step.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['steps', index, 'id'],
          message: `Duplicate step id: ${step.id}`,
        });
      }
      seenStepIds.add(step.id);
      seenStepTypes.add(step.type);
    });

    for (const requiredType of REQUIRED_INTERCHANGE_STEP_TYPES) {
      if (!seenStepTypes.has(requiredType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['steps'],
          message: `Missing required interchange step type: ${requiredType}`,
        });
      }
    }

    const connectingSet = new Set(data.connectingLines.map((c) => c.line));
    for (const requiredLine of ['purple', 'aqua'] as const) {
      if (!connectingSet.has(requiredLine)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['connectingLines'],
          message: `Missing connecting line entry for ${requiredLine}`,
        });
      }
    }
  });

export type DistrictCourtInterchange = z.infer<typeof DistrictCourtInterchangeSchema>;

export const InterchangeQuerySchema = z.object({
  line: TargetInterchangeLineSchema.optional(),
});
