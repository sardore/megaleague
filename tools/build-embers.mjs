// Map props share the 120 × 170 island frame used in the woods and the sea.
import { writeFileSync } from "node:fs";
const path = (c,d) => '<path fill="#'+c+'" d="'+d+'"/>';
const island = path('372239','M-42 0L-30 29 0 53 30 34 42 0Z')+
  path('643344','M-42 0L-30 29 0 53V0Z')+path('bc5746','M-42 0L0 21 42 0V8L0 31-42 8Z')+
  path('975359','M-42 0L0-22 42 0 0 23Z')+path('b8695b','M-42 0L0-22V23Z');
const flame = path("ff682e","M-14 0Q-26-14-13-31L-9-24Q1-40-2-55Q11-49 12-28L17-36Q30-4 8 3Z")+path("ffd466","M-7 1Q-12-7 1-27Q17-2 5 2Z");
const crystal=path("ff9775","M0 3L-13-4-13-36 0-58 12-36 12-5Z")+path("ffe197","M0-58V-30L-13-36Z")+path("e74a49","M0-30L12-36 12-5 0 3Z");
const art={
  crater: path("5a3549","M-34-3L-12-40 12-40 34-3 0 12Z")+path("352437","M0 12L10-38 34-3Z")+path("ff7134","M-18-30L-11-42 12-42 22-24 7-32 14-14 4-19-3-34-11-15-10-32Z")+'<g transform="translate(0 -43) scale(.53)">'+flame+'</g>',
  spires:'<g transform="translate(-13 -5) scale(.8) rotate(-18)">'+crystal+'</g>'+crystal+'<g transform="translate(14 4) scale(.6) rotate(22)">'+crystal+'</g>',
  kiln:path("573345","M-23-4V-33L-13-46V-62H13V-46L23-33V-4L0 7Z")+path("ae5146","M-23-4V-33L-13-46V-62H0V7Z")+path("ffb143","M-10 0V-17A10 10 0 0 1 10 -17L10 0Z")+path("ffd284","M-16-66H16V-58H-16Z"),
  forge:path("3b293d","M-18 4L-11-14-28-20-34-31H33L20-16 11-14 19 4Z")+path("e58c6c","M-34-31L-18-39H27L33-31Z")+'<g transform="translate(6 -33) rotate(33)">'+path("f9ac53","M-3 0V-43H3V0Z")+path("6d4252","M-19-49H18V-32H-19Z")+path("d88a70","M-19-49H-10V-32H-19Z")+'</g>',
  flare:path("43283c","M-11 2L-6-13-19-27H19L6-13 11 2Z")+path("f9b565","M-22-31H22V-25H-22Z")+'<g transform="translate(0 -31)">'+flame+'</g>',
  basalt:path("ff8b43","M-34 0L0-17 34 0 0 17Z")+path("64364b","M-26 0L0-13 26 0 0 13Z")
};
for(const [name,piece] of Object.entries(art))writeFileSync('assets/media/road/isle-'+name+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -100 120 170">'+island+piece+'</svg>\n');
