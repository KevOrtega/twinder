import { RekognitionClient } from '@aws-sdk/client-rekognition';
import type { Env } from '../config/env';

export const REKOGNITION = Symbol('REKOGNITION');

/** The slice of RekognitionClient we use, so tests can pass a fake. */
export interface RekognitionLike {
  send(command: object): Promise<unknown>;
}

/** A Rekognition client when AWS credentials are configured, otherwise null. */
export function createRekognition(env: Env): RekognitionLike | null {
  if (!env.AWS_REGION || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) return null;
  return new RekognitionClient({
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
  }) as RekognitionLike;
}
