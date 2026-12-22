import multer from 'multer';
import { ValidationError } from '../utils/errors';

const imageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/jpg']);

function createUploader(maxBytes: number) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter: (_req, file, callback) => {
      if (!imageMimeTypes.has(file.mimetype.toLowerCase())) {
        callback(new ValidationError('File harus berupa gambar JPG atau PNG.'));
        return;
      }
      callback(null, true);
    },
  });
}

export const uploadBuktiMiddleware = createUploader(5 * 1024 * 1024).single('file');
export const uploadQrisMiddleware = createUploader(2 * 1024 * 1024).single('file');
