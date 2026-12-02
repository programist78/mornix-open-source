import { parse } from 'node:path';
import express from 'express';
import heicConvert from 'heic-convert';
import multer from 'multer';
import sharp from 'sharp';
import { staticRequestPaths } from '../constants/staticRequestPaths';
import { authMiddleware } from '../middlewares/authMiddleware';
import dailyLimitationsService from '../services/DailyLimitationsService';
import { uploadImageToS3 } from '../utils/aws/uploadImageToS3';
import { sendErrorToTg } from '../utils/sendErrorToTg';

const MAX_IMAGE_DIMENSION = 1200;
const router = express.Router();
const upload = multer();

async function toWebP(file: Express.Multer.File): Promise<Express.Multer.File> {
    const { name, ext } = parse(file.originalname);
    const isHeif =
        ['image/heif', 'image/heic'].includes(file.mimetype) ||
        ['.heif', '.heic'].includes(ext.toLowerCase());

    let source = file.buffer;
    if (isHeif) {
        try {
            // heic-convert accepts byte arrays at runtime. Its type describes the backing buffer.
            const png = await heicConvert({
                buffer: source as unknown as ArrayBufferLike,
                format: 'PNG',
                quality: 1,
            });
            source = Buffer.from(png);
        } catch (error) {
            console.error('HEIC conversion failed:', error);
            throw new Error('Failed to convert HEIC/HEIF image');
        }
    }

    const buffer = await sharp(source)
        .resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, {
            fit: 'inside',
            withoutEnlargement: true,
        })
        .webp({ quality: 100 })
        .toBuffer();

    return {
        ...file,
        originalname: `${name}.webp`,
        mimetype: 'image/webp',
        size: buffer.length,
        buffer,
    };
}

router.post(
    staticRequestPaths.upload,
    authMiddleware,
    upload.single('image'),
    async (req, res) => {
        if (!req.file) {
            return res.status(400).json({ error: 'No file provided.' });
        }
        if (!req.userId) {
            return res.status(401).json({ error: 'Invalid or expired token.' });
        }

        try {
            const image = await toWebP(req.file);
            await dailyLimitationsService.incrementDailyLimitations(
                req.userId,
                'usedUploadImage'
            );
            const url = await uploadImageToS3(image);
            return res.json({ message: 'Successfully uploaded image.', url });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Failed to upload image.';
            if (message.includes('limitInputPixels')) {
                return res
                    .status(413)
                    .json({ error: 'Image dimensions are too large' });
            }
            sendErrorToTg(message, req.userId);
            return res.status(500).json({ error: message });
        }
    }
);

const handleUploadError: express.ErrorRequestHandler = (
    error,
    _req,
    res,
    next
) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({ error: error.message });
    }
    return next(error);
};

router.use(handleUploadError);
export default router;
