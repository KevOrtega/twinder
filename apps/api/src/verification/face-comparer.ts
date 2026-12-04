import { CompareFacesCommand, type CompareFacesCommandOutput } from '@aws-sdk/client-rekognition';
import type { RekognitionLike } from '../aws/rekognition';

export const FACE_COMPARER = Symbol('FACE_COMPARER');

export type FaceResult = 'match' | 'no_match' | 'no_face';

export interface FaceComparer {
  /** Both images must be JPEG or PNG. */
  compare(selfie: Buffer, photo: Buffer): Promise<FaceResult>;
}

export const FACE_SIMILARITY_THRESHOLD = 90;

export class RekognitionFaceComparer implements FaceComparer {
  constructor(private readonly client: RekognitionLike) {}

  async compare(selfie: Buffer, photo: Buffer): Promise<FaceResult> {
    try {
      const out = (await this.client.send(
        new CompareFacesCommand({
          SourceImage: { Bytes: selfie },
          TargetImage: { Bytes: photo },
          SimilarityThreshold: FACE_SIMILARITY_THRESHOLD,
        }),
      )) as CompareFacesCommandOutput;
      return (out.FaceMatches ?? []).length > 0 ? 'match' : 'no_match';
    } catch (err) {
      // Rekognition answers InvalidParameterException when the selfie or the photo has no face.
      if ((err as { name?: string }).name === 'InvalidParameterException') return 'no_face';
      throw err;
    }
  }
}
