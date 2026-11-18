import mongoose from 'mongoose';

let bucket: mongoose.mongo.GridFSBucket | null = null;

export function mediaBucket(): mongoose.mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB is not connected');
  if (!bucket) bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'media' });
  return bucket;
}
