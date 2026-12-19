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

/** What a player can see of one cell they've fired at. */
export type ViewMark =
  | { readonly kind: 'miss' }
  | { readonly kind: 'hit' } // ship identity hidden until sunk
  | { readonly kind: 'sunk'; readonly shipId: string };

/** Everything a player is allowed to know about the opponent's board. */
export type OpponentView = {
  readonly size: number;
  readonly shots: ReadonlyMap<string, ViewMark>; // key = "row,col"
  readonly remaining: readonly ShipSpec[]; // afloat: specs only, never positions
  readonly sunk: readonly PlacedShip[]; // sunk: outline revealed
};
