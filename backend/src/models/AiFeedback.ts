import { Schema, model } from 'mongoose';

const aiFeedbackSchema = new Schema(
  {
    templateId: { type: Schema.Types.ObjectId, ref: 'Template' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Hash of the customer message + screenshot that produced the suggestion. */
    messageHash: { type: String, required: true },
    vote: { type: String, enum: ['up', 'down'], required: true },
    reason: { type: String, default: '', maxlength: 60 },
    confidence: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true },
);

aiFeedbackSchema.index({ userId: 1, messageHash: 1 }, { unique: true });
aiFeedbackSchema.index({ templateId: 1 });

export const AiFeedback = model('AiFeedback', aiFeedbackSchema);
