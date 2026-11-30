export type Coord = { readonly row: number; readonly col: number };
export type Orientation = 'H' | 'V';

export type ShipSpec = {
  readonly id: string;
  readonly name: string;
  readonly length: number;
};

export type PlacedShip = ShipSpec & {
  readonly origin: Coord; // top-left cell
  readonly orientation: Orientation;
};

export type ShotResult =
  | { readonly kind: 'miss' }
  | { readonly kind: 'hit'; readonly shipId: string }
  | { readonly kind: 'sunk'; readonly shipId: string };

export type Board = {
  readonly size: number;
  readonly ships: readonly PlacedShip[];
  readonly shots: ReadonlyMap<string, ShotResult>; // key = "row,col"
};
