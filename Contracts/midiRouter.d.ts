export interface MidiRouterSpec {
  parameters?: Array<{ id?: string; semanticRole?: string }>;
}

export interface RoutedCc {
  id: string;
  cc: number;
  raw: number;
  normalized: number;
}

export interface MidiCcCollision {
  cc: number;
  kept: string;
  dropped: string;
}

export interface MidiRouter {
  parameterCount: number;
  mappedCount: number;
  ccNumbers(): number[];
  unassigned(): string[];
  collisions(): MidiCcCollision[];
  paramForCc(cc: number): string | null;
  ccFor(id: string): number | null;
  routeCc(cc: number, value?: number): RoutedCc | null;
}

export declare function createMidiRouter(spec: MidiRouterSpec): MidiRouter;
