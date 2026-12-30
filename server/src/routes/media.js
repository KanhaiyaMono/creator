import crypto from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import express, { Router } from 'express';
import { config } from '../config.js';
import { requireUser } from '../lib/auth.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { MEDIA_PREFIX, Media, publicMedia } from '../models/Media.js';

const MB = 1024 * 1024;
export const MAX_IMAGE = 15 * MB;
export const MAX_VIDEO = 100 * MB;
const MAX_PER_DAY = 60;
const SAMPLE_DIR = fileURLToPath(new URL('../../sample-media', import.meta.url));

const tooBig = (limit) => new AppError(413, 'TOO_BIG', `That file is too big. Choose one under ${limit / MB} MB.`);

// The type comes from the file's own first bytes, never from what the sender claims.
export function sniff(b) {
  const at = (from, to) => b.toString('latin1', from, to);
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (at(0, 8) === '\x89PNG\r\n\x1a\n') return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (at(0, 4) === 'GIF8') return { kind: 'image', mime: 'image/gif', ext: 'gif' };
  if (at(0, 4) === 'RIFF' && at(8, 12) === 'WEBP') return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (at(4, 8) === 'ftyp') {
    const brand = at(8, 12);
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1', 'heim', 'heis'].includes(brand)) return { kind: 'image', mime: 'image/heic', ext: 'heic' };
    if (brand === 'avif' || brand === 'avis') return null;
    if (brand === 'qt  ') return { kind: 'video', mime: 'video/quicktime', ext: 'mov' };
    if (brand.startsWith('3g')) return { kind: 'video', mime: 'video/3gpp', ext: '3gp' };
    return { kind: 'video', mime: 'video/mp4', ext: 'mp4' };
  }
  if (b.readUInt32BE(0) === 0x1a45dfa3) return { kind: 'video', mime: 'video/webm', ext: 'webm' };
  return null;
}

export const uploadsRouter = Router();
uploadsRouter.use(requireUser);

// The body is the raw file. ?name= keeps the original name for display.
uploadsRouter.post('/', async (req, res) => {
  if (Number(req.headers['content-length'] || 0) > MAX_VIDEO) throw tooBig(MAX_VIDEO);
  const today = await Media.countDocuments({ owner: req.user._id, createdAt: { $gt: new Date(Date.now() - 86400000) } });
  if (today >= MAX_PER_DAY) throw new AppError(429, 'TOO_MANY_TRIES', 'Too many uploads today. Please try again tomorrow.');

  await mkdir(config.uploadDir, { recursive: true });
  const id = crypto.randomBytes(16).toString('hex');
  let type = null;
  let head = Buffer.alloc(0);
  let size = 0;
  const temp = path.join(config.uploadDir, `${id}.part`);
  const check = new Transform({
    transform(chunk, enc, done) {
      size += chunk.length;
      if (!type) {
        head = Buffer.concat([head, chunk]);
        if (head.length < 12) return done();
        type = sniff(head);
        if (!type) return done(badRequest('BAD_FILE', 'Choose a photo or a video'));
        chunk = head;
      }
      const limit = type.kind === 'video' ? MAX_VIDEO : MAX_IMAGE;
      if (size > limit) return done(tooBig(limit));
      done(null, chunk);
    },
  });
  try {
    req.once('close', () => { if (!req.complete) check.destroy(badRequest('BAD_FILE', 'The upload stopped. Please try again.')); });
    req.pipe(check);
    await pipeline(check, createWriteStream(temp));
    if (!type) throw badRequest('BAD_FILE', 'Choose a photo or a video');
  } catch (err) {
    req.unpipe(check);
    req.resume();
    await rm(temp, { force: true });
    throw err;
  }
  const file = `${id}.${type.ext}`;
  await rename(temp, path.join(config.uploadDir, file));
  const name = String(req.query.name || '').replace(/[\\/\u0000-\u001f]/g, '').slice(0, 100) || file;
  const media = await Media.create({ owner: req.user._id, file, name, kind: type.kind, mime: type.mime, size });
  res.status(201).json({ media: publicMedia(media) });
});

// Only a file this person uploaded can be attached to their proof, task or message.
export async function ownMedia(user, url, kinds = ['image', 'video']) {
  if (!url) return '';
  const file = url.startsWith(MEDIA_PREFIX) ? url.slice(MEDIA_PREFIX.length) : '';
  const media = file && (await Media.findOne({ file, owner: user._id }));
  if (!media) throw badRequest('BAD_FILE', 'Upload the file again');
  if (!kinds.includes(media.kind)) throw badRequest('BAD_FILE', kinds[0] === 'video' ? 'Choose a video' : 'Choose a photo');
  return url;
}

export const mediaFiles = Router();
mediaFiles.use((req, res, next) => {
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});
mediaFiles.use('/samples', express.static(SAMPLE_DIR, { index: false, maxAge: '1d' }));
mediaFiles.get('/:file', async (req, res, next) => {
  const media = /^[a-f0-9]{32}\.[a-z0-9]+$/.test(req.params.file) && (await Media.findOne({ file: req.params.file }));
  if (!media) throw notFound('File not found');
  res.sendFile(media.file, { root: config.uploadDir, dotfiles: 'allow', maxAge: '7d', headers: { 'Content-Type': media.mime } }, (err) => {
    if (err && !res.headersSent) next(notFound('File not found'));
  });
});
