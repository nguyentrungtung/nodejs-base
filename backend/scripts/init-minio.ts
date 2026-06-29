/**
 * One-time setup script: creates the MinIO bucket and sets a public-read policy.
 * Run: npx ts-node -r tsconfig-paths/register scripts/init-minio.ts
 */
import {
  S3Client,
  CreateBucketCommand,
  PutBucketPolicyCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';

const ENDPOINT = process.env['STORAGE_ENDPOINT'] ?? 'http://localhost:9000';
const BUCKET = process.env['STORAGE_BUCKET'] ?? 'myapp-uploads';
const ACCESS_KEY = process.env['STORAGE_ACCESS_KEY'] ?? 'minioadmin';
const SECRET_KEY = process.env['STORAGE_SECRET_KEY'] ?? 'minioadmin';
const REGION = process.env['STORAGE_REGION'] ?? 'us-east-1';

const client = new S3Client({
  endpoint: ENDPOINT,
  region: REGION,
  forcePathStyle: true,
  credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY },
});

async function bucketExists(bucket: string): Promise<boolean> {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log(`Connecting to MinIO at ${ENDPOINT} ...`);

  if (await bucketExists(BUCKET)) {
    console.log(`Bucket "${BUCKET}" already exists, skipping creation.`);
  } else {
    await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
    console.log(`Bucket "${BUCKET}" created.`);
  }

  // Set public-read policy so uploaded files are accessible via direct URL
  const policy = JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${BUCKET}/*`],
      },
    ],
  });

  await client.send(new PutBucketPolicyCommand({ Bucket: BUCKET, Policy: policy }));
  console.log(`Public-read policy applied to bucket "${BUCKET}".`);
  console.log('MinIO init complete.');
}

main().catch((err) => {
  console.error('MinIO init failed:', err);
  process.exit(1);
});
