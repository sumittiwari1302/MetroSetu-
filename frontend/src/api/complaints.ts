import type {
  ComplaintDraftRequest,
  ComplaintDraftResponse,
} from '@shared/types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Generates a deterministic English or Marathi RTO/PMPML complaint draft.
 */
export async function createComplaintDraft(
  input: ComplaintDraftRequest,
  signal?: AbortSignal
): Promise<ComplaintDraftResponse> {
  const response = await fetch(`${API_BASE_URL}/api/complaints/draft`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(input),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Unable to generate complaint draft (HTTP ${response.status}).`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        errorMessage = errBody.error;
      }
    } catch {
      // Ignore JSON parse errors on non-JSON responses.
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as ComplaintDraftResponse;
}
