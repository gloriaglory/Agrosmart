export type Region = {
  name: string;
  latitude: number;
  longitude: number;
};

export const tanzaniaRegions: Region[] = [
  { name: "Arusha", latitude: -3.3869, longitude: 36.68299 },
  { name: "Dar es Salaam", latitude: -6.7924, longitude: 39.2083 },
  { name: "Dodoma", latitude: -6.163, longitude: 35.7516 },
  { name: "Geita", latitude: -2.865, longitude: 32.2355 },
  { name: "Iringa", latitude: -7.7706, longitude: 35.6945 },
  { name: "Kagera", latitude: -1.3325, longitude: 31.4913 },
  { name: "Katavi", latitude: -6.4174, longitude: 31.1825 },
  { name: "Kigoma", latitude: -4.8824, longitude: 29.6615 },
  { name: "Kilimanjaro", latitude: -3.0674, longitude: 37.3556 },
  { name: "Lindi", latitude: -10.0026, longitude: 39.7311 },
  { name: "Manyara", latitude: -4.0237, longitude: 36.7526 },
  { name: "Mara", latitude: -1.7766, longitude: 34.1536 },
  { name: "Mbeya", latitude: -8.9109, longitude: 33.4599 },
  { name: "Morogoro", latitude: -6.8276, longitude: 37.6591 },
  { name: "Mtwara", latitude: -10.2656, longitude: 40.1826 },
  { name: "Mwanza", latitude: -2.5164, longitude: 32.8958 },
  { name: "Njombe", latitude: -9.332, longitude: 34.7697 },
  { name: "Pemba North", latitude: -5.0061, longitude: 39.725 },
  { name: "Pemba South", latitude: -5.365, longitude: 39.7 },
  { name: "Pwani", latitude: -7.2329, longitude: 38.7737 },
  { name: "Rukwa", latitude: -7.9667, longitude: 31.25 },
  { name: "Ruvuma", latitude: -10.6818, longitude: 35.654 },
  { name: "Shinyanga", latitude: -3.6619, longitude: 33.4236 },
  { name: "Simiyu", latitude: -2.7786, longitude: 34.1535 },
  { name: "Singida", latitude: -4.8161, longitude: 34.7436 },
  { name: "Songwe", latitude: -9.1072, longitude: 32.9361 },
  { name: "Tabora", latitude: -5.0151, longitude: 32.8045 },
  { name: "Tanga", latitude: -5.0697, longitude: 39.0726 },
  { name: "Zanzibar Central/South", latitude: -6.2167, longitude: 39.35 },
  { name: "Zanzibar North", latitude: -5.9077, longitude: 39.2998 },
  { name: "Zanzibar Urban/West", latitude: -6.1659, longitude: 39.2026 },
];

export type FarmingArea = Region & { region: string };

// Main farming districts. Regional coordinates above are the regional capitals, which are
// often towns or highlands unlike the region's main farmland (Mbeya city is 1,700 m up,
// while the region's rice comes from Kyela and the Usangu plains in Mbarali). Points sit on
// farmland, checked against MapSPAM.
export const farmingAreas: FarmingArea[] = [
  { name: "Kyela", region: "Mbeya", latitude: -9.58, longitude: 33.87 },
  { name: "Mbarali", region: "Mbeya", latitude: -8.75, longitude: 34.1 },
  { name: "Chunya", region: "Mbeya", latitude: -8.53, longitude: 33.43 },
  { name: "Rungwe", region: "Mbeya", latitude: -9.25, longitude: 33.65 },
  { name: "Kilombero", region: "Morogoro", latitude: -8.13, longitude: 36.68 },
  { name: "Kahama", region: "Shinyanga", latitude: -3.84, longitude: 32.6 },
  { name: "Kishapu", region: "Shinyanga", latitude: -3.62, longitude: 33.87 },
  { name: "Kwimba", region: "Mwanza", latitude: -2.95, longitude: 33.33 },
  { name: "Urambo", region: "Tabora", latitude: -5.07, longitude: 32.05 },
  { name: "Bariadi", region: "Simiyu", latitude: -2.8, longitude: 33.98 },
  { name: "Moshi Rural", region: "Kilimanjaro", latitude: -3.25, longitude: 37.3 },
  { name: "Karatu", region: "Arusha", latitude: -3.34, longitude: 35.67 },
  { name: "Babati", region: "Manyara", latitude: -4.21, longitude: 35.75 },
  { name: "Hanang", region: "Manyara", latitude: -4.45, longitude: 35.4 },
  { name: "Mufindi", region: "Iringa", latitude: -8.6, longitude: 35.3 },
  { name: "Makambako", region: "Njombe", latitude: -8.85, longitude: 34.83 },
  { name: "Mbinga", region: "Ruvuma", latitude: -10.93, longitude: 35.0 },
  { name: "Tunduru", region: "Ruvuma", latitude: -11.1, longitude: 37.35 },
  { name: "Newala", region: "Mtwara", latitude: -10.95, longitude: 39.28 },
  { name: "Masasi", region: "Mtwara", latitude: -10.73, longitude: 38.8 },
  { name: "Ruangwa", region: "Lindi", latitude: -10.07, longitude: 38.93 },
  { name: "Muleba", region: "Kagera", latitude: -1.85, longitude: 31.65 },
  { name: "Kasulu", region: "Kigoma", latitude: -4.58, longitude: 30.1 },
  { name: "Sumbawanga", region: "Rukwa", latitude: -7.95, longitude: 31.62 },
  { name: "Kongwa", region: "Dodoma", latitude: -6.2, longitude: 36.42 },
  { name: "Iramba", region: "Singida", latitude: -4.27, longitude: 34.37 },
  { name: "Lushoto", region: "Tanga", latitude: -4.8, longitude: 38.29 },
  { name: "Korogwe", region: "Tanga", latitude: -5.15, longitude: 38.47 },
  { name: "Rufiji", region: "Pwani", latitude: -8.0, longitude: 38.77 },
  { name: "Chato", region: "Geita", latitude: -2.64, longitude: 31.77 },
];
