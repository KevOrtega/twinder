import { CompareFacesCommand } from '@aws-sdk/client-rekognition';
import { describe, expect, it, vi } from 'vitest';
import { RekognitionFaceComparer } from '../../src/verification/face-comparer';

describe('RekognitionFaceComparer', () => {
  it('matches when Rekognition finds the face with similarity >= 90', async () => {
    const send = vi.fn(async (_cmd: object) => ({ FaceMatches: [{ Similarity: 97 }] }));
    const selfie = Buffer.from('s');
    const photo = Buffer.from('p');
    expect(await new RekognitionFaceComparer({ send }).compare(selfie, photo)).toBe('match');
    const cmd = send.mock.calls[0][0] as CompareFacesCommand;
    expect(cmd.input).toEqual({ SourceImage: { Bytes: selfie }, TargetImage: { Bytes: photo }, SimilarityThreshold: 90 });
  });

  it('does not match without face matches', async () => {
    const send = vi.fn(async () => ({ FaceMatches: [] }));
    expect(await new RekognitionFaceComparer({ send }).compare(Buffer.from('s'), Buffer.from('p'))).toBe('no_match');
  });

  it('reports no face when Rekognition finds none in the selfie', async () => {
    const send = vi.fn(async () => {
      throw Object.assign(new Error('no face'), { name: 'InvalidParameterException' });
    });
    expect(await new RekognitionFaceComparer({ send }).compare(Buffer.from('s'), Buffer.from('p'))).toBe('no_face');
  });
});
