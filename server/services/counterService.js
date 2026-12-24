import { Counter } from '../models/Counter.js';

export async function nextComplaintCode() {
  const doc = await Counter.findOneAndUpdate(
    { _id: 'complaint_code' },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    }
  ).lean();

  // Offset ensures first generated code is SK-1001 even if initialized at 1000
  const sequenceNumber = Math.max(1001, doc.seq < 1001 ? doc.seq + 1000 : doc.seq);
  return `SK-${sequenceNumber}`;
}

export async function ensureCounterAtLeast(minValue) {
  await Counter.findOneAndUpdate(
    { _id: 'complaint_code' },
    { $max: { seq: minValue } },
    { upsert: true, returnDocument: 'after' }
  );
}
