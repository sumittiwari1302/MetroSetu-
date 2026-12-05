import { Router } from 'express';
import { ComplaintDraftInputSchema } from '../schemas/complaint.schema';
import { buildComplaintDraft } from '../services/complaintBuilder';

export const complaintsRouter = Router();

complaintsRouter.post('/complaints/draft', (req, res) => {
  const parsed = ComplaintDraftInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid complaint draft input',
      details: parsed.error.flatten(),
    });
    return;
  }

  const draft = buildComplaintDraft(parsed.data);
  res.status(200).json(draft);
});
