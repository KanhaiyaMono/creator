import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    file: { type: String, required: true, unique: true }, // random name, so links cannot be guessed
    name: { type: String, default: '' },
    kind: { type: String, enum: ['image', 'video'], required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true },
);

export const Media = mongoose.model('Media', mediaSchema);

export const MEDIA_PREFIX = '/api/v1/media/';

export const publicMedia = (m) => ({ url: MEDIA_PREFIX + m.file, kind: m.kind, name: m.name, size: m.size });
