import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function configureCloudinary() {
  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Uploads a validated image buffer to Cloudinary when configured,
 * or saves it safely inside the confined local /uploads directory.
 * Never stores image binaries in MongoDB.
 */
export async function uploadImageBuffer(buffer, mimetype, folder = 'civicconnect/complaints') {
  configureCloudinary();

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ width: 1600, height: 1200, crop: 'limit', quality: 'auto' }],
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result || !result.secure_url) {
            return reject(new Error('Image upload returned no URL'));
          }
          resolve(result.secure_url);
        }
      );
      uploadStream.end(buffer);
    });
  }

  // Confined local disk storage fallback when Cloudinary credentials are not set
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsRoot)) {
    fs.mkdirSync(uploadsRoot, { recursive: true });
  }

  const ext = MIME_TO_EXT[mimetype] || '.jpg';
  const safeFilename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const resolvedTarget = path.resolve(uploadsRoot, safeFilename);

  if (!resolvedTarget.startsWith(uploadsRoot + path.sep)) {
    throw new Error('Invalid upload target path');
  }

  await fs.promises.writeFile(resolvedTarget, buffer);
  return `/uploads/${safeFilename}`;
}

export default cloudinary;
