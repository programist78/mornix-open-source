import sharp from 'sharp';
import express from 'express';
import multer from 'multer';
import heicConvert from 'heic-convert';
import { staticRequestPaths } from '../constants/staticRequestPaths';
import { authMiddleware } from '../middlewares/authMiddleware';
import { uploadImageToS3 } from '../utils/aws/uploadImageToS3';
import dailyLimitationsService from '../services/DailyLimitationsService';
import { sendErrorToTg } from '../utils';

const router = express.Router();

const MAX_IMAGE_DIMENSION = 1200;

const upload = multer();

router.post(
    staticRequestPaths.upload,
    authMiddleware,
    upload.single('image'),
    async (req, res) => {
        let originalBuffer: Buffer | null = null;
        let webpBuffer: Buffer | null = null;

        try {
            // Обробка помилок multer (наприклад, файл занадто великий)
            if (req.file === undefined) {
                return res.status(400).json({ error: 'No file provided.' });
            }

            originalBuffer = req.file.buffer;

            if (!req.userId) {
                throw new Error('Please check code of your request');
            }

            // Перевірка на HEIF/HEIC формат та конвертація
            const isHeif = req.file.mimetype === 'image/heif' ||
                          req.file.mimetype === 'image/heic' ||
                          req.file.originalname.toLowerCase().endsWith('.heif') ||
                          req.file.originalname.toLowerCase().endsWith('.heic');

            if (isHeif) {
                try {
                    const outputBuffer = await heicConvert({
                        buffer: new Uint8Array(originalBuffer) as any,
                        format: 'PNG',
                        quality: 1
                    }) as ArrayBuffer;
                    originalBuffer = Buffer.from(new Uint8Array(outputBuffer));
                } catch (heicError) {
                    console.error('HEIC conversion error:', heicError);
                    throw new Error('Failed to convert HEIC/HEIF image');
                }
            }

            const fileNameWithoutExtension = req.file.originalname
                .split('.')
                .slice(0, -1)
                .join('.');
            const webpFileName = `${fileNameWithoutExtension}.webp`;

            // Обробка зображення з обмеженням розміру та оптимізацією
            webpBuffer = await sharp(originalBuffer)
                .resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, {
                    fit: 'inside',
                    withoutEnlargement: true,
                })
                .webp({ quality: 100 })
                .toBuffer();

            // Очищення оригінального буфера після обробки
            originalBuffer = null;

            const webpFile = {
                ...req.file,
                originalname: webpFileName,
                buffer: webpBuffer,
            } as Express.Multer.File;

            await dailyLimitationsService.incrementDailyLimitations(
                req.userId,
                'usedUploadImage'
            );
            const url = await uploadImageToS3(webpFile);

            // Очищення webp буфера після завантаження
            webpBuffer = null;

            res.json({ message: 'Successfully uploaded image.', url });
        } catch (error) {
            sendErrorToTg(error as string, req.userId);
            // Очищення буферів у випадку помилки
            originalBuffer = null;
            webpBuffer = null;

            // Явний виклик збирача сміття (опціонально)
            if (global.gc) {
                global.gc();
            }

            // Обробка специфічних помилок
            if (error instanceof Error) {
                if (error.message.includes('limitInputPixels')) {
                    return res.status(413).json({
                        error: 'Image dimensions are too large',
                    });
                }
            }

            res.status(500).json({ error: (error as Error).message });
        }
    }
);

// Обробка помилок multer
router.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({ error: error.message });
    }
    next(error);
});

export default router;
