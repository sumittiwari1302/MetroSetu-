import type { ComplaintDraftInput } from '../schemas/complaint.schema';

export type ComplaintLanguage = 'en' | 'mr';

export interface ComplaintDraftResult {
  authority: string;
  language: ComplaintLanguage;
  subject: string;
  body: string;
  fullText: string;
  generatedAt: string;
}

const AUTHORITY_LABELS: Record<
  ComplaintDraftInput['category'],
  Record<ComplaintLanguage, string>
> = {
  auto_fare: {
    en: 'Pune Regional Transport Office (RTO)',
    mr: 'प्रादेशिक परिवहन कार्यालय (RTO), पुणे',
  },
  shuttle_service: {
    en: 'Pune Mahanagar Parivahan Mahamandal Ltd. (PMPML)',
    mr: 'पुणे महानगर परिवहन महामंडळ लि. (PMPML)',
  },
};

function formatCurrency(amount: number): string {
  return Number.isInteger(amount) ? `₹${amount}` : `₹${amount.toFixed(2)}`;
}

function buildAutoFareDraft(
  input: ComplaintDraftInput,
  timestamp: string
): { subject: string; body: string } {
  const quoted = input.quotedFareInr ?? 0;
  const estimated = input.estimatedFareInr ?? 0;
  const overcharge = Math.max(0, Math.round((quoted - estimated) * 100) / 100);

  if (input.language === 'mr') {
    const lines: string[] = [
      'प्रति,',
      AUTHORITY_LABELS.auto_fare.mr,
      '',
      'विषय: ऑटो रिक्षा जास्त भाडे आकारणीबाबत तक्रार',
      '',
      'महोदय/महोदया,',
      'खालील तपशिलानुसार प्रवासादरम्यान अधिकृत दरपत्रकापेक्षा जास्त भाडे मागण्यात आले:',
      '',
      `- दिनांक व वेळ: ${timestamp}`,
    ];

    if (input.incidentLocation) {
      lines.push(`- ठिकाण: ${input.incidentLocation}`);
    }
    if (input.distanceKm !== undefined) {
      lines.push(`- प्रवासाचे अंतर: ${input.distanceKm} किमी`);
    }
    lines.push(`- अधिकृत अंदाजित भाडे: ${formatCurrency(estimated)}`);
    lines.push(`- चालकाने मागितलेले भाडे: ${formatCurrency(quoted)}`);
    if (overcharge > 0) {
      lines.push(`- अतिरिक्त आकारणी: ${formatCurrency(overcharge)}`);
    }
    if (input.vehiclePlate) {
      lines.push(`- ऑटो क्रमांक: ${input.vehiclePlate}`);
    }
    if (input.notes) {
      lines.push(`- अतिरिक्त माहिती: ${input.notes}`);
    }

    lines.push('', 'कृपया या प्रकरणी योग्य ती तपासणी व कारवाई करावी, ही विनंती.');
    return {
      subject: 'ऑटो रिक्षा जास्त भाडे आकारणीबाबत तक्रार',
      body: lines.join('\n'),
    };
  }

  const lines: string[] = [
    'To,',
    AUTHORITY_LABELS.auto_fare.en,
    '',
    'Subject: Complaint regarding Auto-Rickshaw Overcharging',
    '',
    'Respected Sir/Madam,',
    'I would like to report an auto-rickshaw fare overcharge incident based on the following details:',
    '',
    `- Date & Time: ${timestamp}`,
  ];

  if (input.incidentLocation) {
    lines.push(`- Location: ${input.incidentLocation}`);
  }
  if (input.distanceKm !== undefined) {
    lines.push(`- Trip Distance: ${input.distanceKm} km`);
  }
  lines.push(`- Official Estimated Fare: ${formatCurrency(estimated)}`);
  lines.push(`- Quoted Fare: ${formatCurrency(quoted)}`);
  if (overcharge > 0) {
    lines.push(`- Overcharge Difference: ${formatCurrency(overcharge)}`);
  }
  if (input.vehiclePlate) {
    lines.push(`- Confirmed Vehicle Number: ${input.vehiclePlate}`);
  }
  if (input.notes) {
    lines.push(`- Additional Details: ${input.notes}`);
  }

  lines.push(
    '',
    'Kindly review this complaint and take appropriate action as per Pune RTA tariff rules.'
  );

  return {
    subject: 'Complaint regarding Auto-Rickshaw Overcharging',
    body: lines.join('\n'),
  };
}

function buildShuttleDraft(
  input: ComplaintDraftInput,
  timestamp: string
): { subject: string; body: string } {
  if (input.language === 'mr') {
    const lines: string[] = [
      'प्रति,',
      AUTHORITY_LABELS.shuttle_service.mr,
      '',
      'विषय: PMPML मेट्रो फीडर बस सेवेबाबत तक्रार / अभिप्राय',
      '',
      'महोदय/महोदया,',
      'खालील तपशिलानुसार PMPML फीडर सेवेबाबत नोंद घेत आहे:',
      '',
      `- दिनांक व वेळ: ${timestamp}`,
    ];

    if (input.routeNumber) {
      lines.push(`- बस मार्ग क्रमांक: ${input.routeNumber}`);
    }
    if (input.incidentLocation) {
      lines.push(`- स्थानक / ठिकाण: ${input.incidentLocation}`);
    }
    if (input.vehiclePlate) {
      lines.push(`- वाहन क्रमांक: ${input.vehiclePlate}`);
    }
    if (input.notes) {
      lines.push(`- तपशील: ${input.notes}`);
    }

    lines.push('', 'कृपया प्रवाशांच्या सोयीसाठी आवश्यक ती कार्यवाही करावी.');
    return {
      subject: 'PMPML मेट्रो फीडर बस सेवेबाबत तक्रार / अभिप्राय',
      body: lines.join('\n'),
    };
  }

  const lines: string[] = [
    'To,',
    AUTHORITY_LABELS.shuttle_service.en,
    '',
    'Subject: Feedback / Complaint regarding PMPML Metro Feeder Service',
    '',
    'Respected Sir/Madam,',
    'I would like to report the following issue regarding the PMPML feeder bus service:',
    '',
    `- Date & Time: ${timestamp}`,
  ];

  if (input.routeNumber) {
    lines.push(`- Route Number: ${input.routeNumber}`);
  }
  if (input.incidentLocation) {
    lines.push(`- Station / Location: ${input.incidentLocation}`);
  }
  if (input.vehiclePlate) {
    lines.push(`- Confirmed Vehicle Number: ${input.vehiclePlate}`);
  }
  if (input.notes) {
    lines.push(`- Details: ${input.notes}`);
  }

  lines.push('', 'Kindly look into this matter for smoother last-mile metro connectivity.');

  return {
    subject: 'Feedback / Complaint regarding PMPML Metro Feeder Service',
    body: lines.join('\n'),
  };
}

/**
 * Deterministically builds a factual English or Marathi RTO/PMPML complaint draft
 * using only user-confirmed inputs (never fabricating missing fields).
 */
export function buildComplaintDraft(
  input: ComplaintDraftInput
): ComplaintDraftResult {
  const generatedAt = new Date().toISOString();
  const timestamp = input.incidentTimestamp ?? generatedAt;
  const authority = AUTHORITY_LABELS[input.category][input.language];

  const { subject, body } =
    input.category === 'shuttle_service'
      ? buildShuttleDraft(input, timestamp)
      : buildAutoFareDraft(input, timestamp);

  return {
    authority,
    language: input.language,
    subject,
    body,
    fullText: body,
    generatedAt,
  };
}
