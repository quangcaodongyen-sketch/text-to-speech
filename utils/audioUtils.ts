/**
 * Decodes a base64 string into a Uint8Array.
 * @param base64 The base64 encoded string.
 * @returns A Uint8Array containing the decoded bytes.
 */
function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates a "ting" (bell-like) sound in 16-bit PCM format.
 * @param durationSec Duration in seconds.
 * @param sampleRate Sample rate in Hz.
 * @returns Uint8Array containing the PCM data.
 */
function generateTingPcm(durationSec = 0.8, sampleRate = 24000): Uint8Array {
  const numSamples = Math.floor(durationSec * sampleRate);
  const bytes = new Uint8Array(numSamples * 2);
  const view = new DataView(bytes.buffer);
  
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // frequency of a bell/ting
    const freq = 1200;
    // Envelope: sharp attack, exponential decay
    const decay = Math.exp(-t * 4); 
    const amplitude = 0.5 * decay;
    
    let sample = Math.sin(2 * Math.PI * freq * t) * amplitude;
    sample += Math.sin(2 * Math.PI * (freq * 2.05) * t) * (amplitude * 0.5);
    sample += Math.sin(2 * Math.PI * (freq * 3.1) * t) * (amplitude * 0.25);
    
    sample = Math.max(-1, Math.min(1, sample)); // clamp
    const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    
    view.setInt16(i * 2, intSample, true);
  }
  return bytes;
}

/**
 * Creates a WAV file Blob from base64 encoded raw PCM audio data.
 * The Gemini TTS API returns audio as 1-channel, 24000Hz, 16-bit PCM.
 * @param base64Audio The base64 encoded audio string from the Gemini API.
 * @param appendTing Whether to append a "ting" sound at the end.
 * @returns A Blob representing the WAV file.
 */
export function createWavBlob(base64Audio: string, appendTing: boolean = false): Blob {
  let pcmData = decodeBase64(base64Audio);
  
  if (appendTing) {
    // 0.5 seconds of silence gap before ting
    const silence = new Uint8Array(24000 * 2 * 0.5);
    const tingData = generateTingPcm(0.8, 24000);
    const combined = new Uint8Array(pcmData.length + silence.length + tingData.length);
    combined.set(pcmData);
    combined.set(silence, pcmData.length);
    combined.set(tingData, pcmData.length + silence.length);
    pcmData = combined;
  }
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmData.length;
  const chunkSize = 36 + dataSize;
  const fileSize = 4 + chunkSize;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // Helper to write strings to the DataView
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, 'RIFF');
  view.setUint32(4, fileSize, true);
  writeString(8, 'WAVE');

  // fmt sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Sub-chunk size (16 for PCM)
  view.setUint16(20, 1, true); // Audio format (1 for PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Write PCM data
  for (let i = 0; i < dataSize; i++) {
    view.setUint8(44 + i, pcmData[i]);
  }

  return new Blob([view], { type: 'audio/wav' });
}
