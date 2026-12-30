type RoomBinding = {
  idFromName(name: string): unknown;
  get(id: unknown): {
    fetch(
      url: string,
      init: { headers: Headers },
    ): Response | Promise<Response>;
  };
};
declare const worker: {
  fetch(
    request: Request & {
      cf?: {
        country?: string;
        city?: string;
        regionCode?: string;
        latitude?: string;
        longitude?: string;
      };
    },
    env: {
      VISITS: RoomBinding;
    },
  ): Promise<Response>;
};
export default worker;

type Place = {
  key: string;
  country: string;
  city: string;
  region: string;
  center: number[];
};
export function cityFromEdge(cf: Record<string, unknown>): Place | null;
export function snapshot(
  active: { deserializeAttachment(): { place: Place | null } }[],
  arrival: string | null,
): {
  places: (Place & { count: number })[];
  arrival: string | null;
  total: number;
};

export function reserve(
  kv: { get(key: string): unknown; put(key: string, value: unknown): void },
  now: number,
): boolean;

type Storage = {
  get(key: string): unknown;
  put(key: string, value: unknown): void;
};
export function remember(
  kv: Storage,
  points: number[][],
  place: Place,
  now: number,
): Place & { slot: number; minute: number };
export function restore(kv: Storage, count: number): number[][];
