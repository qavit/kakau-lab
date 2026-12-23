import { computeOrbital, transferables, type OrbitalRequest } from "./compute.ts";

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ key: string; request: OrbitalRequest }>) => void) | null;
  postMessage: (message: unknown, transfer: ArrayBuffer[]) => void;
};

scope.onmessage = ({ data: { key, request } }) => {
  const result = computeOrbital(request);
  scope.postMessage({ key, result }, transferables(result));
};
