try {
  process.loadEnvFile();
} catch {
  // No .env file: use real environment variables.
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  s3Endpoint: required("S3_ENDPOINT"),
  s3Region: process.env.S3_REGION ?? "us-east-1",
  s3AccessKey: required("S3_ACCESS_KEY"),
  s3SecretKey: required("S3_SECRET_KEY"),
  s3Bucket: required("S3_BUCKET"),
  redisUrl: required("REDIS_URL"),
};
