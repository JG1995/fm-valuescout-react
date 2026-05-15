export interface Zone {
  id: string;
  position: string;
  snapX: number;
  snapY: number;
  xMax: number;
  xMin: number;
  yMax: number;
  yMin: number;
}

export const ZONES: Zone[] = [
  {
    id: "GK",
    position: "GK",
    xMin: 0,
    xMax: 100,
    yMin: 90,
    yMax: 100,
    snapX: 50,
    snapY: 93,
  },

  {
    id: "D_L",
    position: "D_L",
    xMin: 0,
    xMax: 33,
    yMin: 75,
    yMax: 90,
    snapX: 18,
    snapY: 82,
  },
  {
    id: "D_CL",
    position: "D_C",
    xMin: 33,
    xMax: 44,
    yMin: 75,
    yMax: 90,
    snapX: 38,
    snapY: 82,
  },
  {
    id: "D_C",
    position: "D_C",
    xMin: 44,
    xMax: 56,
    yMin: 75,
    yMax: 90,
    snapX: 50,
    snapY: 82,
  },
  {
    id: "D_CR",
    position: "D_C",
    xMin: 56,
    xMax: 66,
    yMin: 75,
    yMax: 90,
    snapX: 62,
    snapY: 82,
  },
  {
    id: "D_R",
    position: "D_R",
    xMin: 66,
    xMax: 100,
    yMin: 75,
    yMax: 90,
    snapX: 82,
    snapY: 82,
  },

  {
    id: "WB_L",
    position: "WB_L",
    xMin: 0,
    xMax: 33,
    yMin: 55,
    yMax: 75,
    snapX: 18,
    snapY: 65,
  },
  {
    id: "DM_L",
    position: "DM",
    xMin: 33,
    xMax: 44,
    yMin: 55,
    yMax: 75,
    snapX: 38,
    snapY: 65,
  },
  {
    id: "DM",
    position: "DM",
    xMin: 44,
    xMax: 56,
    yMin: 55,
    yMax: 75,
    snapX: 50,
    snapY: 65,
  },
  {
    id: "DM_R",
    position: "DM",
    xMin: 56,
    xMax: 66,
    yMin: 55,
    yMax: 75,
    snapX: 62,
    snapY: 65,
  },
  {
    id: "WB_R",
    position: "WB_R",
    xMin: 66,
    xMax: 100,
    yMin: 55,
    yMax: 75,
    snapX: 82,
    snapY: 65,
  },

  {
    id: "M_L",
    position: "M_L",
    xMin: 0,
    xMax: 33,
    yMin: 35,
    yMax: 55,
    snapX: 18,
    snapY: 45,
  },
  {
    id: "M_CL",
    position: "M_C",
    xMin: 33,
    xMax: 44,
    yMin: 35,
    yMax: 55,
    snapX: 38,
    snapY: 45,
  },
  {
    id: "M_C",
    position: "M_C",
    xMin: 44,
    xMax: 56,
    yMin: 35,
    yMax: 55,
    snapX: 50,
    snapY: 45,
  },
  {
    id: "M_CR",
    position: "M_C",
    xMin: 56,
    xMax: 66,
    yMin: 35,
    yMax: 55,
    snapX: 62,
    snapY: 45,
  },
  {
    id: "M_R",
    position: "M_R",
    xMin: 66,
    xMax: 100,
    yMin: 35,
    yMax: 55,
    snapX: 82,
    snapY: 45,
  },

  {
    id: "AM_L",
    position: "AM_L",
    xMin: 0,
    xMax: 33,
    yMin: 15,
    yMax: 35,
    snapX: 18,
    snapY: 25,
  },
  {
    id: "AM_CL",
    position: "AM_C",
    xMin: 33,
    xMax: 44,
    yMin: 15,
    yMax: 35,
    snapX: 38,
    snapY: 25,
  },
  {
    id: "AM_C",
    position: "AM_C",
    xMin: 44,
    xMax: 56,
    yMin: 15,
    yMax: 35,
    snapX: 50,
    snapY: 25,
  },
  {
    id: "AM_CR",
    position: "AM_C",
    xMin: 56,
    xMax: 66,
    yMin: 15,
    yMax: 35,
    snapX: 62,
    snapY: 25,
  },
  {
    id: "AM_R",
    position: "AM_R",
    xMin: 66,
    xMax: 100,
    yMin: 15,
    yMax: 35,
    snapX: 82,
    snapY: 25,
  },

  {
    id: "AM_L_top",
    position: "AM_L",
    xMin: 0,
    xMax: 33,
    yMin: 0,
    yMax: 15,
    snapX: 18,
    snapY: 25,
  },
  {
    id: "ST_L",
    position: "ST",
    xMin: 33,
    xMax: 44,
    yMin: 0,
    yMax: 15,
    snapX: 38,
    snapY: 8,
  },
  {
    id: "ST_C",
    position: "ST",
    xMin: 44,
    xMax: 56,
    yMin: 0,
    yMax: 15,
    snapX: 50,
    snapY: 8,
  },
  {
    id: "ST_R",
    position: "ST",
    xMin: 56,
    xMax: 66,
    yMin: 0,
    yMax: 15,
    snapX: 62,
    snapY: 8,
  },
  {
    id: "AM_R_top",
    position: "AM_R",
    xMin: 66,
    xMax: 100,
    yMin: 0,
    yMax: 15,
    snapX: 82,
    snapY: 25,
  },
];

export function resolveZone(x: number, y: number): Zone {
  const cx = Math.max(0, Math.min(100, x));
  const cy = Math.max(0, Math.min(100, y));

  for (const zone of ZONES) {
    const xMatch =
      cx >= zone.xMin && (zone.xMax === 100 ? cx <= 100 : cx < zone.xMax);
    const yMatch =
      cy >= zone.yMin && (zone.yMax === 100 ? cy <= 100 : cy < zone.yMax);
    if (xMatch && yMatch) {
      return zone;
    }
  }

  return ZONES[0];
}
