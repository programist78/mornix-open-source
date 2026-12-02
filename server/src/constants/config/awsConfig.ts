import { S3Client } from '@aws-sdk/client-s3';
import { config } from './env';

let s3Client: S3Client | undefined;

export const getS3Client = () => {
    const region = config.AWS_REGION;
    const accessKeyId = config.AWS_ACCESS_KEY_ID;
    const secretAccessKey = config.AWS_SECRET_ACCESS_KEY;

    if (!region) throw new Error('AWS_REGION is required for image uploads');
    if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
        throw new Error('Set both AWS access keys or use an AWS credential provider');
    }

    s3Client ??= new S3Client({
        region,
        ...(accessKeyId && secretAccessKey && {
            credentials: { accessKeyId, secretAccessKey },
        }),
    });
    return s3Client;
};
