import { requireNativeModule } from "expo";

export type VisionLabel = {
  label: string;
  confidence: number;
};

type MornixVisionModule = {
  classifyImage(uri: string): Promise<VisionLabel[]>;
};

function createUnavailableVisionModule(): MornixVisionModule {
  return {
    classifyImage: async () => [],
  };
}

let nativeVision: MornixVisionModule;

try {
  nativeVision = requireNativeModule<MornixVisionModule>("MornixVision");
} catch {
  nativeVision = createUnavailableVisionModule();
}

export const MornixVision: MornixVisionModule = {
  classifyImage: (uri: string) => nativeVision.classifyImage(uri),
};
