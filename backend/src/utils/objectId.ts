import { Types } from 'mongoose';
import { z } from 'zod';

export const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), 'Invalid id');
export const idParams = z.object({ id: objectId });
