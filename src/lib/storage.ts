import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { writeFile, mkdir, unlink } from 'fs/promises'
import path from 'path'

// Credentials/config come from environment variables at runtime:
// AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET
function s3Config() {
    const region = process.env.AWS_REGION
    const bucket = process.env.AWS_S3_BUCKET
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
    if (!region || !bucket || !accessKeyId || !secretAccessKey) return null
    return { region, bucket, accessKeyId, secretAccessKey }
}

let client: S3Client | null = null
function getClient(cfg: NonNullable<ReturnType<typeof s3Config>>) {
    if (!client) {
        client = new S3Client({
            region: cfg.region,
            credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
        })
    }
    return client
}

function s3BaseUrl(cfg: { bucket: string; region: string }) {
    return `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/`
}

/** Stores an uploaded image (S3 when configured, local public/uploads otherwise) and returns its URL. */
export async function saveUpload(file: File): Promise<string> {
    const buffer = Buffer.from(await file.arrayBuffer())
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filename = `${Date.now()}-${safeName}`
    const cfg = s3Config()

    if (cfg) {
        const key = `uploads/${filename}`
        await getClient(cfg).send(
            new PutObjectCommand({
                Bucket: cfg.bucket,
                Key: key,
                Body: buffer,
                ContentType: file.type || 'application/octet-stream',
            })
        )
        return `${s3BaseUrl(cfg)}${key}`
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads')
    await mkdir(uploadDir, { recursive: true })
    await writeFile(path.join(uploadDir, filename), buffer)
    return `/uploads/${filename}`
}

/** Removes a previously stored image (S3 object or local file). Never throws. */
export async function removeUpload(url: string | null | undefined) {
    if (!url) return
    try {
        const cfg = s3Config()
        if (cfg && url.startsWith(s3BaseUrl(cfg))) {
            const key = decodeURIComponent(url.slice(s3BaseUrl(cfg).length))
            await getClient(cfg).send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }))
        } else if (url.startsWith('/')) {
            await unlink(path.join(process.cwd(), 'public', url))
        }
    } catch { }
}
