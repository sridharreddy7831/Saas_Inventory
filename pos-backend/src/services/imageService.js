/**
 * Image Upload Service
 * Supports AWS S3 and local filesystem fallback
 */
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

let s3Client = null;

const getS3Client = () => {
    if (!s3Client && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
        s3Client = new S3Client({
            region: process.env.AWS_REGION || 'ap-south-1',
            credentials: {
                accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            },
        });
    }
    return s3Client;
};

/**
 * Upload image to S3 or local storage
 * @param {object} file - Multer file object
 * @param {string} folder - Folder/prefix for organizing files
 * @returns {string} URL of the uploaded file
 */
const uploadImage = async (file, folder = 'products') => {
    const s3 = getS3Client();

    if (s3 && process.env.S3_BUCKET_NAME) {
        return await uploadToS3(file, folder);
    }

    return uploadToLocal(file, folder);
};

/**
 * Upload to AWS S3
 */
const uploadToS3 = async (file, folder) => {
    const key = `${folder}/${uuidv4()}${path.extname(file.originalname)}`;

    const command = new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
    });

    await getS3Client().send(command);

    return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
};

/**
 * Upload to local filesystem
 */
const uploadToLocal = (file, folder) => {
    const uploadDir = path.join(__dirname, '../../uploads', folder);

    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filename = `${uuidv4()}${path.extname(file.originalname)}`;
    const filepath = path.join(uploadDir, filename);

    // If using disk storage, file is already saved by multer
    // If using memory storage (S3 fallback), write the buffer
    if (file.buffer) {
        fs.writeFileSync(filepath, file.buffer);
    }

    const baseUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
    return `${baseUrl}/uploads/${folder}/${filename}`;
};

/**
 * Delete image from S3
 */
const deleteFromS3 = async (imageUrl) => {
    const s3 = getS3Client();
    if (!s3) return;

    try {
        const key = imageUrl.split('.amazonaws.com/')[1];
        if (!key) return;

        const command = new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
        });

        await s3.send(command);
    } catch (error) {
        console.error('Error deleting S3 image:', error.message);
    }
};

module.exports = {
    uploadImage,
    deleteFromS3,
};
