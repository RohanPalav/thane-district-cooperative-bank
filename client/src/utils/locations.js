/** Numbers managed branches or ATMs for the directory, and gives each one a map link. */
export const toLocations = (entries) =>
  entries.map((entry, index) => ({
    ...entry,
    id: index + 1,
    latitude: entry.latitude ?? undefined,
    longitude: entry.longitude ?? undefined,
    googleMapsUrl: entry.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Thane District Central Co-operative Bank ${entry.name} ${entry.address}`)}`,
  }));
