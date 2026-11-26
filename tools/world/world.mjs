// The open world's frame: game metres from lat/lon, the same linear mapping Baldy's box always used (x east, z south,
// origin at the Baldy box centre), extended over the whole Wood River Valley from Bellevue to north of Sun Valley.
export const MLON = 7650.63 / 0.095, MLAT = 7795.76 / 0.07, LON_C = -114.4025, LAT_C = 43.67;
export const WBOX = { lat0: 43.445, lat1: 43.72, lon0: -114.47, lon1: -114.235 };
export const xOf = lon => (lon - LON_C) * MLON, zOf = lat => (LAT_C - lat) * MLAT;
export const lonOfX = x => x / MLON + LON_C, latOfZ = z => LAT_C - z / MLAT;
export const WX0 = xOf(WBOX.lon0), WX1 = xOf(WBOX.lon1), WZ0 = zOf(WBOX.lat1), WZ1 = zOf(WBOX.lat0);
