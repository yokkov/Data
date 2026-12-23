export type Photo = { src: string; /** point à entourer, de 0 à 1 */ focus?: [number, number] };
type Base = { start: number };

export type Scene =
  | (Base & { type: 'panne'; title: string; accent: string })
  | (Base & { type: 'stop'; title: string; text: string })
  | (Base & { type: 'tests'; items: Array<{ at: number; label: string; kind: 'cable' | 'chargeur' | 'poussiere' }>; failAt: number; failText: string })
  | (Base & { type: 'piece'; intro: string; name: string; accent: string; nameAt: number; photos: [Photo, Photo, Photo] })
  | (Base & { type: 'repare'; title: string; accent: string })
  | (Base & { type: 'cta'; title: string; accent: string; bubbles: Array<{ at: number; text: string }>; badge: string; city: string });

export type Sub = { s: number; e: number; words: Array<{ w: string; s: number }> };

export type PubProps = {
  duration: number;
  audio?: string;
  scenes: Scene[];
  subs: Sub[];
};
