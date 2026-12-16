export interface ReadinessProbe {
  /** True when every dependency the API needs to serve traffic is reachable. */
  isReady(): Promise<boolean>;
}

export const READINESS_PROBE = Symbol('ReadinessProbe');
