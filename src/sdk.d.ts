export interface Voice {
  readonly id: "zf_001" | "zf_002" | "zm_010";
  readonly speaker: number;
}
export declare const voices: readonly Voice[];
export type Resource =
  | Blob
  | ArrayBuffer
  | ArrayBufferView
  | { url: string; sha256?: string };
export interface Resources {
  engine: Resource;
  wasm: Resource;
  bindings: Resource;
  model: Resource;
  voices: Resource;
  tokens: Resource;
  lexicon: Resource;
}
export interface AudioResult {
  pcm: Float32Array;
  sampleRate: 24000;
  elapsedMs: number;
}
export interface Options {
  voice?: Voice["id"];
  speed?: number;
  maxDuration?: number;
  onSentence?: (audio: {
    pcm: Float32Array;
    sampleRate: 24000;
    index: number;
    text: string;
  }) => void;
}
export declare class ChineseVoca {
  constructor(options?: {
    workerUrl?: string | URL | Blob;
    onProgress?: (progress: Record<string, unknown>) => void;
  });
  readonly state: string;
  load(resources: Resources): Promise<{ sampleRate: 24000; speakers: 103 }>;
  synthesize(text: string, options?: Options): Promise<AudioResult>;
  speak(text: string, options?: Options): Promise<AudioResult>;
  cancel(): void;
  dispose(): Promise<void>;
}
export declare const MAX_BYTES: number;
