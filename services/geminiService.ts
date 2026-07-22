import { GoogleGenAI, Modality } from "@google/genai";

export interface TTSRequest {
  text: string;
  voiceId: string;
  speed: number;
  pitch: number;
  isSSML: boolean;
  mode?: 'single' | 'dialogue';
  voiceId2?: string;
  speaker1Name?: string;
  speaker2Name?: string;
  apiKey?: string;
}

export async function generateSpeech({ 
  text, 
  voiceId, 
  speed, 
  pitch, 
  isSSML, 
  mode = 'single', 
  voiceId2, 
  speaker1Name, 
  speaker2Name,
  apiKey
}: TTSRequest): Promise<string> {
  // Use provided API key or fallback to env
  const keyToUse = apiKey || (typeof process !== 'undefined' && process.env.API_KEY) || (import.meta as any).env?.VITE_API_KEY;
  if (!keyToUse) {
    throw new Error("Vui lòng nhập Gemini API Key để sử dụng tính năng này.");
  }
  const ai = new GoogleGenAI({ apiKey: keyToUse });

  let prompt = text;
  let speechConfig: any = {
    voiceConfig: {
      prebuiltVoiceConfig: { voiceName: voiceId },
    },
  };

  // Handle Multi-Speaker Dialogue Mode
  if (mode === 'dialogue' && voiceId2 && speaker1Name && speaker2Name) {
    speechConfig = {
      multiSpeakerVoiceConfig: {
        speakerVoiceConfigs: [
          {
            speaker: speaker1Name,
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceId } },
          },
          {
            speaker: speaker2Name,
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceId2 } },
          },
        ],
      },
    };
    // In dialogue mode, we send the raw script. 
    // SSML wrapping for speed/pitch is typically not used on the entire dialogue block in the same way.
    prompt = text;
  } else if (!isSSML) {
    // Single speaker processing
    // Convert speed (1.0) to rate percentage (100%) and pitch (-12 to 12) to semitones string ("-2st")
    const rate = Math.round(speed * 100);
    const pitchStr = `${pitch >= 0 ? '+' : ''}${pitch}st`;
    // Wrap plain text in SSML to apply speed and pitch
    prompt = `<speak><prosody rate="${rate}%" pitch="${pitchStr}">${text}</prosody></speak>`;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: speechConfig,
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("No audio data received from the API.");
    }
    
    return base64Audio;
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate speech from Gemini API.");
  }
}